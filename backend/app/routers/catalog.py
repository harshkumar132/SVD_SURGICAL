import re
from datetime import datetime, timezone
from typing import Optional
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query
from ..database import get_db
from ..schemas import BrandCreate, CategoryCreate, ProductCreate, StockUpdate
from ..security import get_current_admin

router = APIRouter(prefix="/api", tags=["Catalog"])


def serialize(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


@router.get("/categories")
async def list_categories():
    db = get_db()
    docs = await db.categories.find().sort("name", 1).to_list(100)
    return [serialize(d) for d in docs]


@router.post("/categories", dependencies=[Depends(get_current_admin)])
async def create_category(payload: CategoryCreate):
    db = get_db()
    if await db.categories.find_one({"slug": payload.slug}):
        raise HTTPException(status_code=400, detail="Category slug already exists")
    res = await db.categories.insert_one(payload.model_dump())
    return serialize(await db.categories.find_one({"_id": res.inserted_id}))


@router.put("/categories/{cat_id}", dependencies=[Depends(get_current_admin)])
async def update_category(cat_id: str, payload: CategoryCreate):
    if not ObjectId.is_valid(cat_id):
        raise HTTPException(status_code=400, detail="Invalid category ID")
    db = get_db()
    await db.categories.update_one({"_id": ObjectId(cat_id)}, {"$set": payload.model_dump(exclude_unset=True)})
    doc = await db.categories.find_one({"_id": ObjectId(cat_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Category not found")
    return serialize(doc)


@router.delete("/categories/{cat_id}", dependencies=[Depends(get_current_admin)])
async def delete_category(cat_id: str):
    if not ObjectId.is_valid(cat_id):
        raise HTTPException(status_code=400, detail="Invalid category ID")
    db = get_db()
    if await db.products.count_documents({"category_id": cat_id}) > 0:
        raise HTTPException(status_code=400, detail="Cannot delete category with assigned products")
    await db.categories.delete_one({"_id": ObjectId(cat_id)})
    return {"deleted": True}


@router.get("/products")
async def list_products(
    search: Optional[str] = Query(None),
    category_id: Optional[str] = Query(None),
    brand: Optional[str] = Query(None),
    availability: Optional[str] = Query(None),
    max_price: Optional[float] = Query(None),
    sort: str = Query("featured"),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    include_all_images: bool = Query(False),
):
    try:
        db = get_db()
        query: dict = {}
        if category_id and category_id != "all":
            query["category_id"] = category_id
        if brand and brand != "all":
            query["brand"] = brand
        if availability == "in":
            query["stock"] = {"$gt": 0}
        elif availability == "out":
            query["stock"] = {"$lte": 0}
        if max_price is not None:
            query["price"] = {"$lte": max_price}
        if search:
            safe_search = re.escape(search)
            query["$or"] = [
                {"name": {"$regex": safe_search, "$options": "i"}},
                {"brand": {"$regex": safe_search, "$options": "i"}},
                {"model": {"$regex": safe_search, "$options": "i"}},
                {"short_desc": {"$regex": safe_search, "$options": "i"}},
            ]

        sort_spec = [("featured", -1), ("created_at", -1)]
        if sort == "price-asc":
            sort_spec = [("price", 1)]
        elif sort == "price-desc":
            sort_spec = [("price", -1)]
        elif sort == "newest":
            sort_spec = [("created_at", -1)]
        elif sort == "best":
            sort_spec = [("sold", -1)]

        projection = None if include_all_images else {"images": {"$slice": 1}}

        cursor = (
            db.products.find(query, projection)
            .sort(sort_spec)
            .skip(skip)
            .limit(limit)
        )
        docs = await cursor.to_list(length=limit)
        return [serialize(d) for d in docs]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load products: {str(e)}")


@router.get("/products/{product_id}")
async def get_product(product_id: str):
    if not ObjectId.is_valid(product_id):
        raise HTTPException(status_code=400, detail="Invalid product ID")
    try:
        db = get_db()
        doc = await db.products.find_one({"_id": ObjectId(product_id)})
        if not doc:
            raise HTTPException(status_code=404, detail="Product not found")
        return serialize(doc)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load product: {str(e)}")


@router.post("/products", dependencies=[Depends(get_current_admin)])
async def create_product(payload: ProductCreate):
    db = get_db()
    data = payload.model_dump()
    data["sold"] = 0
    data["created_at"] = datetime.now(timezone.utc).isoformat()
    res = await db.products.insert_one(data)
    return serialize(await db.products.find_one({"_id": res.inserted_id}))


@router.put("/products/{product_id}", dependencies=[Depends(get_current_admin)])
async def update_product(product_id: str, payload: ProductCreate):
    if not ObjectId.is_valid(product_id):
        raise HTTPException(status_code=400, detail="Invalid product ID")
    db = get_db()
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields to update")
    await db.products.update_one({"_id": ObjectId(product_id)}, {"$set": updates})
    doc = await db.products.find_one({"_id": ObjectId(product_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Product not found")
    return serialize(doc)


@router.patch("/products/{product_id}/stock", dependencies=[Depends(get_current_admin)])
async def update_stock(product_id: str, payload: StockUpdate):
    if not ObjectId.is_valid(product_id):
        raise HTTPException(status_code=400, detail="Invalid product ID")
    db = get_db()
    await db.products.update_one({"_id": ObjectId(product_id)}, {"$set": {"stock": payload.stock}})
    doc = await db.products.find_one({"_id": ObjectId(product_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Product not found")
    return serialize(doc)


@router.delete("/products/{product_id}", dependencies=[Depends(get_current_admin)])
async def delete_product(product_id: str):
    if not ObjectId.is_valid(product_id):
        raise HTTPException(status_code=400, detail="Invalid product ID")
    db = get_db()
    await db.products.delete_one({"_id": ObjectId(product_id)})
    return {"deleted": True}


@router.get("/brands")
async def list_brands():
    db = get_db()
    docs = await db.brands.find().sort("name", 1).to_list(200)
    return [serialize(d) for d in docs]


@router.post("/brands", dependencies=[Depends(get_current_admin)])
async def create_brand(payload: BrandCreate):
    db = get_db()
    name = payload.name.strip()
    description = (payload.description or "").strip()
    if await db.brands.find_one({"name": {"$regex": f"^{re.escape(name)}$", "$options": "i"}}):
        raise HTTPException(status_code=400, detail="Brand already exists")
    res = await db.brands.insert_one({"name": name, "description": description})
    return serialize(await db.brands.find_one({"_id": res.inserted_id}))


@router.put("/brands/{brand_id}", dependencies=[Depends(get_current_admin)])
async def update_brand(brand_id: str, payload: BrandCreate):
    if not ObjectId.is_valid(brand_id):
        raise HTTPException(status_code=400, detail="Invalid brand ID")
    db = get_db()
    name = payload.name.strip()
    description = (payload.description or "").strip()
    await db.brands.update_one(
        {"_id": ObjectId(brand_id)},
        {"$set": {"name": name, "description": description}},
    )
    doc = await db.brands.find_one({"_id": ObjectId(brand_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Brand not found")
    return serialize(doc)


@router.delete("/brands/{brand_id}", dependencies=[Depends(get_current_admin)])
async def delete_brand(brand_id: str):
    if not ObjectId.is_valid(brand_id):
        raise HTTPException(status_code=400, detail="Invalid brand ID")
    db = get_db()
    await db.brands.delete_one({"_id": ObjectId(brand_id)})
    return {"deleted": True}