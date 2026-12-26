from fastapi import APIRouter, HTTPException, status
from ..database import get_db
from ..schemas import LoginRequest
from ..security import create_access_token, verify_password

router = APIRouter(prefix="/api/auth", tags=["Auth"])


@router.post("/login")
async def login(payload: LoginRequest):
    email = payload.email.lower().strip()
    db = get_db()
    user = await db.users.find_one({"email": email})
    if not user or user.get("role") != "admin" or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    token = create_access_token({"sub": user["email"], "role": "admin"})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"email": user["email"], "name": user.get("name", "Admin"), "role": "admin"},
    }