import os
import smtplib
from datetime import datetime, timezone
from email.message import EmailMessage
from urllib.parse import quote
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query
from ..database import get_db
from ..schemas import OrderCreate, OrderStatusUpdate
from ..security import get_current_admin

router = APIRouter(prefix="/api/orders", tags=["Orders"])


def serialize(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


def format_delivery(currency: str, fee: float) -> str:
    if not fee or float(fee) == 0:
        return "FREE"
    return f"{currency} {float(fee):,.0f}"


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
        f"Thank you for your order with {shop_name}!\n"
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
                adm_msg["Subject"] = f"New Order Received: {order['order_id']} ({currency} {order['total']:,.0f})"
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


@router.post("")
async def create_order(payload: OrderCreate):
    db = get_db()
    shop_settings = await db.settings.find_one({"key": "main"}) or {
        "shop_name": "SVD Surgical",
        "currency": "PKR",
        "delivery_fee": 200,
        "free_delivery_min": 15000,
        "whatsapp": "923161397481",
        "phone": "03161397481",
        "email": "harshrohra573@gmail.com",
    }

    order_items = []
    subtotal = 0.0
    for item in payload.items:
        prod = await db.products.find_one({"_id": ObjectId(item.product_id)})
        if not prod:
            raise HTTPException(status_code=404, detail=f"Product {item.product_id} not found")
        if prod["stock"] < item.qty:
            raise HTTPException(status_code=400, detail=f"Insufficient stock for {prod['name']}")
        unit_price = (
            prod.get("discount_price")
            if prod.get("discount_price") and prod["discount_price"] < prod["price"]
            else prod["price"]
        )
        subtotal += unit_price * item.qty
        order_items.append({
            "product_id": str(prod["_id"]),
            "name": prod["name"],
            "model": prod["model"],
            "qty": item.qty,
            "unit_price": unit_price,
        })

    delivery_fee = (
        0.0
        if subtotal >= shop_settings.get("free_delivery_min", 15000)
        else float(shop_settings.get("delivery_fee", 200))
    )
    count = await db.orders.count_documents({})
    order_id = f"ORD-{1001 + count}"

    doc = {
        "order_id": order_id,
        "customer_name": payload.customer_name,
        "email": (payload.email or "").strip(),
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

    # Deduct inventory and update sold count
    for it in order_items:
        await db.products.update_one(
            {"_id": ObjectId(it["product_id"])},
            {"$inc": {"stock": -it["qty"], "sold": it["qty"]}},
        )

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

    if order["status"] != "Cancelled" and payload.status == "Cancelled":
        for it in order["items"]:
            await db.products.update_one(
                {"_id": ObjectId(it["product_id"])},
                {"$inc": {"stock": it["qty"]}},
            )

    await db.orders.update_one({"order_id": order_id}, {"$set": {"status": payload.status}})
    return serialize(await db.orders.find_one({"order_id": order_id}))