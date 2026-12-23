import csv
import io
from bson import ObjectId
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from ..database import get_db
from ..schemas import OfferCreate, ShopSettingsUpdate
from ..security import get_current_admin

router = APIRouter(prefix="/api", tags=["Admin & Public Config"])


def serialize(doc: dict) -> dict:
    if doc and "_id" in doc:
        doc["id"] = str(doc.pop("_id"))
    return doc


@router.get("/settings")
async def get_settings():
    db = get_db()
    doc = await db.settings.find_one({"key": "main"})
    return serialize(doc) if doc else {}


@router.put("/settings", dependencies=[Depends(get_current_admin)])
async def update_settings(payload: ShopSettingsUpdate):
    db = get_db()
    data = payload.model_dump()
    data["key"] = "main"
    await db.settings.update_one({"key": "main"}, {"$set": data}, upsert=True)
    return serialize(await db.settings.find_one({"key": "main"}))


@router.get("/offers")
async def list_offers(active_only: bool = Query(False)):
    db = get_db()
    query = {"active": True} if active_only else {}
    docs = await db.offers.find(query).to_list(50)
    return [serialize(d) for d in docs]


@router.post("/offers", dependencies=[Depends(get_current_admin)])
async def create_offer(payload: OfferCreate):
    db = get_db()
    res = await db.offers.insert_one(payload.model_dump())
    return serialize(await db.offers.find_one({"_id": res.inserted_id}))


@router.delete("/offers/{offer_id}", dependencies=[Depends(get_current_admin)])
async def delete_offer(offer_id: str):
    db = get_db()
    await db.offers.delete_one({"_id": ObjectId(offer_id)})
    return {"deleted": True}


@router.get("/admin/dashboard", dependencies=[Depends(get_current_admin)])
async def dashboard_summary():
    db = get_db()
    orders = await db.orders.find().to_list(1000)
    products = await db.products.find().to_list(1000)
    shop_settings = await db.settings.find_one({"key": "main"}) or {}
    threshold = shop_settings.get("low_stock_threshold", 10)

    valid_orders = [o for o in orders if o.get("status") != "Cancelled"]
    revenue = sum(o.get("total", 0) for o in valid_orders)
    units_sold = sum(sum(i.get("qty", 0) for i in o.get("items", [])) for o in valid_orders)
    low_stock = [serialize(p) for p in products if p.get("stock", 0) <= threshold]

    return {
        "total_revenue": revenue,
        "total_orders": len(orders),
        "new_orders": sum(1 for o in orders if o.get("status") == "New"),
        "units_sold": units_sold,
        "low_stock_count": len(low_stock),
        "low_stock_items": low_stock[:10],
    }


@router.get("/admin/customers", dependencies=[Depends(get_current_admin)])
async def list_customers():
    db = get_db()
    orders = await db.orders.find().to_list(2000)
    customers: dict = {}
    for o in orders:
        key = o["phone"]
        if key not in customers:
            customers[key] = {"name": o["customer_name"], "phone": key, "address": o["address"], "orders": 0, "total_spent": 0.0}
        customers[key]["orders"] += 1
        if o.get("status") != "Cancelled":
            customers[key]["total_spent"] += o.get("total", 0)
    return sorted(customers.values(), key=lambda c: c["total_spent"], reverse=True)


@router.get("/admin/reports/export", dependencies=[Depends(get_current_admin)])
async def export_orders_csv():
    db = get_db()
    orders = await db.orders.find().sort("created_at", -1).to_list(5000)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Order ID", "Date", "Customer", "Phone", "Payment", "Source", "Status", "Subtotal", "Delivery", "Total"])
    for o in orders:
        writer.writerow([
            o.get("order_id"), o.get("created_at", "")[:10], o.get("customer_name"),
            o.get("phone"), o.get("payment_method"), o.get("source", "Checkout"),
            o.get("status"), o.get("subtotal"), o.get("delivery_fee"), o.get("total"),
        ])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=surgical_shop_sales_report.csv"},
    )
