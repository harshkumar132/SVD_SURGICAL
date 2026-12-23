from datetime import datetime, timezone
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


def build_whatsapp_url(shop_settings: dict, order: dict) -> str:
    currency = shop_settings.get("currency", "PKR")
    phone = "".join(ch for ch in str(shop_settings.get("whatsapp", "")) if ch.isdigit())
    lines = [
        f"Hello *{shop_settings.get('shop_name', 'Surgical Shop')}*!",
        f"Order ID: *{order['order_id']}*",
        "",
    ]
    for idx, it in enumerate(order["items"], start=1):
        lines.append(f"{idx}. *{it['name']}* (Model: {it['model']})")
        lines.append(f"   Qty: {it['qty']} x {currency} {it['unit_price']:,.0f} = {currency} {it['qty'] * it['unit_price']:,.0f}")
    lines.extend([
        "",
        f"Subtotal: {currency} {order['subtotal']:,.0f}",
        f"Delivery: {'FREE' if order['delivery_fee'] == 0 else f'{currency} {order["delivery_fee"]:,.0f}'}",
        f"*Total Bill: {currency} {order['total']:,.0f}*",
        "",
        f"Name: {order['customer_name']}",
        f"Phone: {order['phone']}",
        f"Address: {order['address']}",
        f"Payment: {order['payment_method']}",
    ])
    if order.get("notes"):
        lines.append(f"Notes: {order['notes']}")
    return f"https://wa.me/{phone}?text={quote('\n'.join(lines))}"


@router.post("")
async def create_order(payload: OrderCreate):
    db = get_db()
    shop_settings = await db.settings.find_one({"key": "main"}) or {
        "shop_name": "MedCore Surgical",
        "currency": "PKR",
        "delivery_fee": 350,
        "free_delivery_min": 15000,
        "whatsapp": "923005550192",
    }

    order_items = []
    subtotal = 0.0
    for item in payload.items:
        prod = await db.products.find_one({"_id": ObjectId(item.product_id)})
        if not prod:
            raise HTTPException(status_code=404, detail=f"Product {item.product_id} not found")
        if prod["stock"] < item.qty:
            raise HTTPException(status_code=400, detail=f"Insufficient stock for {prod['name']}")
        unit_price = prod.get("discount_price") if prod.get("discount_price") and prod["discount_price"] < prod["price"] else prod["price"]
        subtotal += unit_price * item.qty
        order_items.append({
            "product_id": str(prod["_id"]),
            "name": prod["name"],
            "model": prod["model"],
            "qty": item.qty,
            "unit_price": unit_price,
        })

    delivery_fee = 0.0 if subtotal >= shop_settings.get("free_delivery_min", 15000) else float(shop_settings.get("delivery_fee", 350))
    count = await db.orders.count_documents({})
    order_id = f"ORD-{1001 + count}"

    doc = {
        "order_id": order_id,
        "customer_name": payload.customer_name,
        "phone": payload.phone,
        "address": payload.address,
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
