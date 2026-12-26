from fastapi import APIRouter, HTTPException, status
from ..database import get_db
from ..schemas import LoginRequest
from ..security import create_access_token, verify_password

router = APIRouter(prefix="/api/auth", tags=["Auth"])

# Sirf ye emails admin login kar sakti hain (apni exact emails yahan likhein)
ALLOWED_ADMIN_EMAILS = {
    "harshrohra573@gmail.com",
    "hk8483641@gmail.com",
    "svdmedicos@gmail.com"
}


@router.post("/login")
async def login(payload: LoginRequest):
    email = payload.email.lower().strip()
    if email not in ALLOWED_ADMIN_EMAILS:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: this email is not authorized for admin.",
        )

    db = get_db()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    token = create_access_token({"sub": user["email"], "role": user.get("role", "admin")})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"email": user["email"], "name": user.get("name", "Admin"), "role": user.get("role", "admin")},
    }