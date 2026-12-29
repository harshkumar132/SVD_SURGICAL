import asyncio
import getpass
from motor.motor_asyncio import AsyncIOMotorClient
from app.config import settings
from app.security import hash_password


async def main():
    email = input("New Admin Email: ").strip().lower()
    password = getpass.getpass("New Strong Password: ")

    client = AsyncIOMotorClient(settings.mongodb_uri)
    db = client[settings.database_name]

    await db.users.update_one(
        {"email": email},
        {"$set": {
            "email": email,
            "name": "Shop Owner",
            "role": "admin",
            "password_hash": hash_password(password),
        }},
        upsert=True,
    )
    print(f"Admin user saved: {email}")

    # Optional: remove old default demo admin so nobody can log in with admin123
    choice = input("Delete old admin@medcoresurgical.com? (y/n): ").strip().lower()
    if choice == "y":
        await db.users.delete_one({"email": "admin@medcoresurgical.com"})
        print("Old demo admin deleted.")

    client.close()


if __name__ == "__main__":
    asyncio.run(main())
    