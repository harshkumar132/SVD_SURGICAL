from motor.motor_asyncio import AsyncIOMotorClient
from .config import settings

client: AsyncIOMotorClient | None = None
db = None


async def connect_db():
    global client, db
    client = AsyncIOMotorClient(settings.mongodb_uri)
    db = client[settings.database_name]
    await create_indexes()


async def close_db():
    global client
    if client:
        client.close()


async def create_indexes():
    await db.users.create_index("email", unique=True)
    await db.categories.create_index("slug", unique=True)
    await db.products.create_index("category_id")
    await db.products.create_index("brand")
    await db.products.create_index([("name", "text"), ("short_desc", "text"), ("model", "text")])
    await db.orders.create_index("order_id", unique=True)
    await db.orders.create_index("phone")
    await db.orders.create_index("status")
    await db.orders.create_index("created_at")


def get_db():
    return db
