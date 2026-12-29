import os
import secrets
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from urllib.parse import quote
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query
from ..database import get_db
from ..schemas import OrderCreate, OrderStatusUpdate, OtpRequest
from ..security import get_current_admin

router = APIRouter(prefix="/api/orders", tags=["Orders"])
MAX_OTP_ATTEMPTS = 5


def serialize(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


def format_delivery(currency: str, fee: float) -> str:
    if not fee or float(fee) == 0:
        return "FREE"
    return f"{currency} {float(fee):,.0f}"


def send_otp_email(shop_settings: dict, to_email: str, customer_name: str, otp: str) -> None:
    email_user = os.getenv("EMAIL_USER", "").strip()
    email_pass = os.getenv("EMAIL_APP_PASSWORD", "").strip()
    if not email_user or not email_pass:
        raise HTTPException(
            status_code=500,
            detail="Email service is not configured (missing EMAIL_USER / EMAIL_APP_PASSWORD).",
        )

    shop_name = shop_settings.get("shop_name", "SVD Surgical")
    greeting_name = customer_name.strip() or "Customer"
    body = (
        f"Assalam-o-Alaikum {greeting_name},\n\n"
        f"Your order verification code for {shop_name} is:\n\n"
        f"    {otp}\n\n"
        f"This code is valid for 10 minutes. Enter it on the checkout page to confirm your order.\n\n"
        f"If you did not request this order, you can ignore this email.\n"
    )

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=15) as smtp:
            smtp.login(email_user, email_pass)
            msg = EmailMessage()
            msg["Subject"] = f"Your Order Verification Code: {otp} - {shop_name}"
            msg["From"] = f"{shop_name} <{email_user}>"
            msg["To"] = to_email
            msg.set_content(body)
            smtp.send_message(msg)
    except Exception as e:
        print("OTP email error:", e)
        raise HTTPException(status_code=500, detail="Could not send verification email. Please check email address.")


def send_order_emails(shop_settings: dict, order: dict) -> bool:
    email_user = os.getenv("EMAIL_USER", "").strip()
    email_pass = os.getenv("EMAIL_APP_PASSWORD", "").strip()
    if not email_user or not email_pass:
        return False

    shop_name = shop_settings.get("shop_name", "SVD Surgical")
    currency = shop_settings.get("currency", "PKR")
    admin_email = (shop_settings.get("email") or email_user).strip()
    customer_email = (order.get("email") or "").strip()
    delivery_text = format_delivery(currency, order["delivery_fee"])

    item_lines = "\n".join(
        f"- {it['name']} x{it['qty']} = {currency} {it['qty'] * it['unit_price']:,.0f}"
        for it in order["items"]
    )
    body = (
        f"Assalam-o-Alaikum {order['customer_name']},\n\n"
        f"Your order with {shop_name} is CONFIRMED!\n"
        f"Order ID: {order['order_id']}\n"
        f"Status: {order['status']}\n\n"
        f"Items:\n{item_lines}\n\n"
        f"Subtotal: {currency} {order['subtotal']:,.0f}\n"
        f"Delivery: {delivery_text}\n"
        f"Total Bill: {currency} {order['total']:,.0f}\n"
        f"Payment Method: {order['payment_method']}\n\n"
        f"Delivery Address:\n{order['address']}\n"
        f"Phone: {order['phone']}\n\n"
        f"For support, contact us at {shop_settings.get('phone', '03161397481')} or {admin_email}.\n"
    )

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=15) as smtp:
            smtp.login(email_user, email_pass)

            if customer_email and "@" in customer_email:
                cust_msg = EmailMessage()
                cust_msg["Subject"] = f"Order Confirmed: {order['order_id']} - {shop_name}"
                cust_msg["From"] = f"{shop_name} <{email_user}>"
                cust_msg["To"] = customer_email
                cust_msg.set_content(body)
                smtp.send_message(cust_msg)

            if admin_email and "@" in admin_email:
                adm_msg = EmailMessage()
                adm_msg["Subject"] = f"New Verified Order: {order['order_id']} ({currency} {order['total']:,.0f})"
                adm_msg["From"] = f"{shop_name} <{email_user}>"
                adm_msg["To"] = admin_email
                adm_msg.set_content(body)
                smtp.send_message(adm_msg)
        return True
    except Exception as e:
        print("Email send error:", e)
        return False


def build_whatsapp_url(shop_settings: dict, order: dict) -> str:
    currency = shop_settings.get("currency", "PKR")
    phone = "".join(ch for ch in str(shop_settings.get("whatsapp", "")) if ch.isdigit())
    if phone.startswith("0"):
        phone = "92" + phone[1:]
    delivery_text = format_delivery(currency, order["delivery_fee"])
    lines = [
        f"Hello *{shop_settings.get('shop_name', 'SVD Surgical')}*!",
        f"Order ID: *{order['order_id']}*",
        "",
    ]
    for idx, it in enumerate(order["items"], start=1):
        lines.append(f"{idx}. *{it['name']}* (Model: {it['model']})")
        lines.append(
            f"   Qty: {it['qty']} x {currency} {it['unit_price']:,.0f} = {currency} {it['qty'] * it['unit_price']:,.0f}"
        )
    lines.extend([
        "",
        f"Subtotal: {currency} {order['subtotal']:,.0f}",
        f"Delivery: {delivery_text}",
        f"*Total Bill: {currency} {order['total']:,.0f}*",
        "",
        f"Name: {order['customer_name']}",
        f"Phone: {order['phone']}",
        f"Address: {order['address']}",
        f"Payment: {order['payment_method']}",
    ])
    if order.get("notes"):
        lines.append(f"Notes: {order['notes']}")
    message = "\n".join(lines)
    return f"https://wa.me/{phone}?text={quote(message)}"


@router.post("/request-otp")
async def request_order_otp(payload: OtpRequest):
    db = get_db()
    email = payload.email.strip().lower()
    if "@" not in email or "." not in email:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    shop_settings = await db.settings.find_one({"key": "main"}) or {"shop_name": "SVD Surgical"}
    otp = str(secrets.randbelow(900000) + 100000)
    expires_at = (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()

    await db.order_otps.update_one(
        {"email": email},
        {"$set": {"email": email, "otp": otp, "expires_at": expires_at, "attempts": 0}},
        upsert=True,
    )

    send_otp_email(shop_settings, email, payload.customer_name, otp)
    return {"sent": True, "message": f"Verification code sent to {email}"}


@router.post("")
async def create_order(payload: OrderCreate):
    db = get_db()
    email = (payload.email or "").strip().lower()
    otp = (payload.otp or "").strip()

    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="Email address is required for order verification.")
    if not otp:
        raise HTTPException(status_code=400, detail="Please enter the 6-digit verification code sent to your email.")

    otp_doc = await db.order_otps.find_one({"email": email})
    if not otp_doc:
        raise HTTPException(status_code=400, detail="No active verification code found. Please request a new code.")

    if otp_doc.get("attempts", 0) >= MAX_OTP_ATTEMPTS:
        await db.order_otps.delete_one({"email": email})
        raise HTTPException(status_code=429, detail="Too many wrong attempts. Please request a new verification code.")

    expires_at = otp_doc.get("expires_at")
    if expires_at:
        try:
            exp_dt = datetime.fromisoformat(expires_at)
            if datetime.now(timezone.utc) > exp_dt:
                await db.order_otps.delete_one({"email": email})
                raise HTTPException(status_code=400, detail="Verification code expired. Please request a new code.")
        except HTTPException:
            raise
        except Exception:
            pass

    if otp_doc.get("otp") != otp:
        await db.order_otps.update_one({"email": email}, {"$inc": {"attempts": 1}})
        raise HTTPException(status_code=400, detail="Invalid verification code. Please check your email and try again.")

    shop_settings = await db.settings.find_one({"key": "main"}) or {
        "shop_name": "SVD Surgical",
        "currency": "PKR",
        "delivery_fee": 200,
        "free_delivery_min": 15000,
        "whatsapp": "923161397481",
        "phone": "03161397481",
        "email": "harshrohra573@gmail.com",
    }

    # Merge duplicate product_id entries so stock can't be oversold within a single order
    qty_by_product: dict[str, int] = {}
    for item in payload.items:
        if not ObjectId.is_valid(item.product_id):
            raise HTTPException(status_code=400, detail=f"Invalid product ID: {item.product_id}")
        qty_by_product[item.product_id] = qty_by_product.get(item.product_id, 0) + item.qty

    order_items = []
    deducted = []
    subtotal = 0.0

    try:
        for pid, qty in qty_by_product.items():
            prod = await db.products.find_one_and_update(
                {"_id": ObjectId(pid), "stock": {"$gte": qty}},
                {"$inc": {"stock": -qty, "sold": qty}},
                return_document=True,
            )
            if not prod:
                exists = await db.products.find_one({"_id": ObjectId(pid)})
                if not exists:
                    raise HTTPException(status_code=404, detail=f"Product {pid} not found")
                raise HTTPException(status_code=400, detail=f"Insufficient stock for {exists['name']}")

            deducted.append((pid, qty))
            unit_price = (
                prod["discount_price"]
                if prod.get("discount_price") and prod["discount_price"] < prod["price"]
                else prod["price"]
            )
            subtotal += unit_price * qty
            order_items.append({
                "product_id": pid,
                "name": prod["name"],
                "model": prod.get("model", ""),
                "qty": qty,
                "unit_price": unit_price,
            })

        delivery_fee = (
            0.0
            if subtotal >= shop_settings.get("free_delivery_min", 15000)
            else float(shop_settings.get("delivery_fee", 200))
        )
        date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
        order_id = f"ORD-{date_part}-{secrets.token_hex(3).upper()}"

        doc = {
            "order_id": order_id,
            "customer_name": payload.customer_name,
            "email": email,
            "verified": True,
            "phone": payload.phone,
            "address": payload.address,
            "city": (payload.city or "").strip(),
            "payment_method": payload.payment_method,
            "notes": payload.notes,
            "source": payload.source,
            "items": order_items,
            "subtotal": subtotal,
            "delivery_fee": delivery_fee,
            "total": subtotal + delivery_fee,
            "status": "New",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        res = await db.orders.insert_one(doc)
    except Exception:
        for pid, qty in deducted:
            await db.products.update_one(
                {"_id": ObjectId(pid)},
                {"$inc": {"stock": qty, "sold": -qty}},
            )
        raise

    await db.order_otps.delete_one({"email": email})

    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)
    doc["email_sent"] = send_order_emails(shop_settings, doc)
    doc["whatsapp_url"] = build_whatsapp_url(shop_settings, doc)
    return doc


@router.get("", dependencies=[Depends(get_current_admin)])
async def list_orders(status: str = Query("all")):
    db = get_db()
    query = {} if status == "all" else {"status": status}
    docs = await db.orders.find(query).sort("created_at", -1).to_list(500)
    return [serialize(d) for d in docs]


@router.patch("/{order_id}/status", dependencies=[Depends(get_current_admin)])
async def update_order_status(order_id: str, payload: OrderStatusUpdate):
    db = get_db()
    order = await db.orders.find_one({"order_id": order_id})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    old_status = order["status"]
    new_status = payload.status

    if old_status != "Cancelled" and new_status == "Cancelled":
        for it in order["items"]:
            await db.products.update_one(
                {"_id": ObjectId(it["product_id"])},
                {"$inc": {"stock": it["qty"], "sold": -it["qty"]}},
            )

    elif old_status == "Cancelled" and new_status != "Cancelled":
        deducted = []
        try:
            for it in order["items"]:
                updated = await db.products.find_one_and_update(
                    {"_id": ObjectId(it["product_id"]), "stock": {"$gte": it["qty"]}},
                    {"$inc": {"stock": -it["qty"], "sold": it["qty"]}},
                )
                if not updated:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Not enough stock to restore order item: {it['name']}",
                    )
                deducted.append(it)
        except Exception:
            for it in deducted:
                await db.products.update_one(
                    {"_id": ObjectId(it["product_id"])},
                    {"$inc": {"stock": it["qty"], "sold": -it["qty"]}},
                )
            raise

    await db.orders.update_one({"order_id": order_id}, {"$set": {"status": new_status}})
    return serialize(await db.orders.find_one({"order_id": order_id}))