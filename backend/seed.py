import asyncio
import os
from datetime import datetime, timezone
from motor.motor_asyncio import AsyncIOMotorClient
from app.config import settings
from app.security import hash_password


async def seed():
    admin_email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    admin_password = os.getenv("ADMIN_PASSWORD", "").strip()

    client = AsyncIOMotorClient(settings.mongodb_uri)
    db = client[settings.database_name]

    # Default admin user (read strictly from environment variables)
    if admin_email:
        if not await db.users.find_one({"email": admin_email}):
            if not admin_password:
                client.close()
                raise RuntimeError("ADMIN_PASSWORD environment variable is required to create the admin user.")
            await db.users.insert_one({
                "email": admin_email,
                "name": "Shop Owner",
                "role": "admin",
                "password_hash": hash_password(admin_password),
            })
            print(f"Created admin user: {admin_email}")
        else:
            print(f"Admin user already exists: {admin_email}")
    else:
        print("Skipping admin creation (ADMIN_EMAIL not set).")

    # Shop settings
    await db.settings.update_one(
        {"key": "main"},
        {"$setOnInsert": {
            "key": "main",
            "shop_name": "SVD Surgical",
            "tagline": "Precision Medical & Surgical Supplies",
            "phone": "03161397481",
            "whatsapp": "923161397481",
            "email": "harshrohra573@gmail.com",
            "address": "Plot 14, Medical Supply Plaza, Station Road, Sukkur, Pakistan",
            "currency": "PKR",
            "delivery_fee": 200,
            "free_delivery_min": 15000,
            "delivery_time": "2-4 working days nationwide",
            "low_stock_threshold": 10,
            "payment_methods": [
                {"id": "cod", "label": "Cash on Delivery (COD)", "enabled": True, "instructions": "Pay on delivery."},
                {"id": "bank", "label": "Bank Transfer", "enabled": True, "instructions": "Share receipt on email."},
                {"id": "wallet", "label": "EasyPaisa / JazzCash", "enabled": True, "instructions": "Details shared via email."},
            ],
        }},
        upsert=True,
    )

    # Categories
    cat_seed = [
        ("Surgical Instruments", "surgical-instruments", "Scissors, forceps, clamps & OT sets"),
        ("Diagnostic Equipment", "diagnostic-equipment", "Stethoscopes, BP monitors & oximeters"),
        ("Disposable Items", "disposable-items", "Gloves, masks, syringes & PPE"),
        ("Dressing Material", "dressing-material", "Bandages, sterile gauze & cotton"),
        ("Hospital Equipment", "hospital-equipment", "Wheelchairs, beds & ward furniture"),
        ("Laboratory Equipment", "laboratory-equipment", "Microscopes & diagnostic lab supplies"),
    ]
    cat_ids = {}
    for name, slug, desc in cat_seed:
        existing = await db.categories.find_one({"slug": slug})
        if existing:
            cat_ids[slug] = str(existing["_id"])
        else:
            res = await db.categories.insert_one({"name": name, "slug": slug, "description": desc, "image": ""})
            cat_ids[slug] = str(res.inserted_id)

    # Sample Products
    if await db.products.count_documents({}) == 0:
        now = datetime.now(timezone.utc).isoformat()
        await db.products.insert_many([
            {"name": 'Mayo Dissecting Scissors (Curved, 6.75")', "category_id": cat_ids["surgical-instruments"], "brand": "SialMed Pro", "model": "SM-MS170", "price": 1850, "discount_price": 1550, "stock": 42, "sold": 128, "featured": True, "best_seller": True, "new_arrival": False, "short_desc": "Forged surgical stainless steel curved Mayo scissors.", "images": [], "specs": {"Material": "AISI 420 Steel", "Autoclavable": "Yes (134°C)"}, "created_at": now},
            {"name": "Kelly Hemostat Forceps (Set of 3)", "category_id": cat_ids["surgical-instruments"], "brand": "SurgiCraft", "model": "SC-KH300", "price": 3200, "discount_price": None, "stock": 18, "sold": 94, "featured": True, "best_seller": True, "new_arrival": False, "short_desc": "Locking hemostat clamps with serrated jaws.", "images": [], "specs": {"Pieces": "3", "Lock": "3-Stage Ratchet"}, "created_at": now},
            {"name": "Dual-Head Cardiology Stethoscope", "category_id": cat_ids["diagnostic-equipment"], "brand": "MediPulse", "model": "MP-CD92", "price": 8900, "discount_price": 7600, "stock": 25, "sold": 165, "featured": True, "best_seller": True, "new_arrival": False, "short_desc": "High-acuity acoustic chestpiece with tunable diaphragm.", "images": [], "specs": {"Tubing": "Latex-free 27 inch", "Warranty": "2 Years"}, "created_at": now},
            {"name": "Automatic Digital Upper-Arm BP Monitor", "category_id": cat_ids["diagnostic-equipment"], "brand": "CardioCare", "model": "CC-BP400", "price": 6500, "discount_price": 5800, "stock": 8, "sold": 112, "featured": False, "best_seller": True, "new_arrival": True, "short_desc": "Clinically accurate BP apparatus with backlit LCD.", "images": [], "specs": {"Memory": "2 x 90 Readings", "Cuff": "22-42 cm"}, "created_at": now},
            {"name": "Powder-Free Nitrile Exam Gloves (Box of 100)", "category_id": cat_ids["disposable-items"], "brand": "SafeGuard Med", "model": "SG-NG100-M", "price": 1450, "discount_price": 1250, "stock": 120, "sold": 410, "featured": True, "best_seller": True, "new_arrival": False, "short_desc": "Textured fingertip latex-free blue nitrile gloves.", "images": [], "specs": {"Material": "100% Nitrile", "Qty": "100 / Box"}, "created_at": now},
            {"name": "3-Ply Surgical Face Masks (Box of 50)", "category_id": cat_ids["disposable-items"], "brand": "SafeGuard Med", "model": "SG-FM50", "price": 450, "discount_price": None, "stock": 200, "sold": 520, "featured": False, "best_seller": True, "new_arrival": False, "short_desc": "Fluid-resistant melt-blown filter masks.", "images": [], "specs": {"Filtration": "BFE >= 98%", "Qty": "50 / Box"}, "created_at": now},
            {"name": 'Sterile Cotton Gauze Swabs 4x4" (Pack of 100)', "category_id": cat_ids["dressing-material"], "brand": "HealTex", "model": "HT-GS404", "price": 950, "discount_price": 820, "stock": 75, "sold": 198, "featured": False, "best_seller": False, "new_arrival": False, "short_desc": "Absorbent 12-ply 100% cotton gauze swabs.", "images": [], "specs": {"Ply": "12-Ply", "Dimensions": "4x4 inches"}, "created_at": now},
            {"name": "Foldable Steel Wheelchair (Heavy Duty)", "category_id": cat_ids["hospital-equipment"], "brand": "CareMobility", "model": "CM-WC120", "price": 28500, "discount_price": 25900, "stock": 7, "sold": 38, "featured": True, "best_seller": False, "new_arrival": True, "short_desc": "Chrome-plated foldable steel frame wheelchair.", "images": [], "specs": {"Capacity": "120 kg", "Seat Width": "18 inches"}, "created_at": now},
            {"name": "Binocular Compound Lab Microscope (1000x)", "category_id": cat_ids["laboratory-equipment"], "brand": "OptiLab", "model": "OL-BM1000", "price": 54000, "discount_price": 49500, "stock": 9, "sold": 29, "featured": True, "best_seller": False, "new_arrival": True, "short_desc": "Research-grade binocular microscope with LED light.", "images": [], "specs": {"Magnification": "40x-1000x", "Illumination": "3W LED"}, "created_at": now},
        ])

    if await db.offers.count_documents({}) == 0:
        await db.offers.insert_many([
            {"title": "Hospital Bulk Setup Discount", "badge": "10% OFF", "code": "CLINIC10", "discount_percent": 10, "description": "Up to 10% off on diagnostic kits and instrument bundles.", "active": True},
            {"title": "Free Delivery on Large Orders", "badge": "FREE DELIVERY", "code": "FREESHIP", "discount_percent": 0, "description": "Zero delivery fee on orders above PKR 15,000.", "active": True},
        ])

    print("Seed completed successfully.")
    client.close()


if __name__ == "__main__":
    asyncio.run(seed())