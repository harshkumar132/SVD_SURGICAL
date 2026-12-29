import os
import secrets
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from fastapi import APIRouter, HTTPException, status
from ..database import get_db
from ..schemas import LoginRequest
from ..security import create_access_token, verify_password

router = APIRouter(prefix="/api/auth", tags=["Auth"])
MAX_OTP_ATTEMPTS = 5


def send_admin_otp_email(to_email: str, otp: str) -> None:
    email_user = os.getenv("EMAIL_USER", "").strip()
    email_pass = os.getenv("EMAIL_APP_PASSWORD", "").strip()
    if not email_user or not email_pass:
        raise HTTPException(
            status_code=500,
            detail="Email 2FA is not configured (missing EMAIL_USER / EMAIL_APP_PASSWORD).",
        )

    body = (
        "SVD Surgical Admin Login Verification\n\n"
        f"Your 6-digit login code is:\n\n    {otp}\n\n"
        "This code is valid for 5 minutes.\n"
        "If you did NOT try to log in, please change your admin password immediately.\n"
    )
    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=15) as smtp:
            smtp.login(email_user, email_pass)
            msg = EmailMessage()
            msg["Subject"] = f"Admin Login Code: {otp} - SVD Surgical"
            msg["From"] = f"SVD Surgical Security <{email_user}>"
            msg["To"] = to_email
            msg.set_content(body)
            smtp.send_message(msg)
    except Exception as e:
        print("Admin OTP email error:", e)
        raise HTTPException(status_code=500, detail="Could not send 2FA verification email.")


@router.post("/login")
async def login(payload: LoginRequest):
    db = get_db()
    email = payload.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if user.get("role", "admin") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )

    otp = (payload.otp or "").strip()

    if not otp:
        code = str(secrets.randbelow(900000) + 100000)
        expires_at = (datetime.now(timezone.utc) + timedelta(minutes=5)).isoformat()
        await db.admin_otps.update_one(
            {"email": email},
            {"$set": {"email": email, "otp": code, "expires_at": expires_at, "attempts": 0}},
            upsert=True,
        )
        send_admin_otp_email(email, code)
        return {
            "otp_required": True,
            "message": f"6-digit security code sent to {email}",
        }

    otp_doc = await db.admin_otps.find_one({"email": email})
    if not otp_doc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No active code found. Please sign in again.",
        )

    if otp_doc.get("attempts", 0) >= MAX_OTP_ATTEMPTS:
        await db.admin_otps.delete_one({"email": email})
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many wrong attempts. Please sign in again to get a new code.",
        )

    expires_at = otp_doc.get("expires_at")
    if expires_at:
        try:
            if datetime.now(timezone.utc) > datetime.fromisoformat(expires_at):
                await db.admin_otps.delete_one({"email": email})
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Verification code expired. Please sign in again.",
                )
        except HTTPException:
            raise
        except Exception:
            pass

    if otp_doc.get("otp") != otp:
        await db.admin_otps.update_one({"email": email}, {"$inc": {"attempts": 1}})
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid verification code",
        )

    await db.admin_otps.delete_one({"email": email})
    token = create_access_token({"sub": user["email"], "role": user.get("role", "admin")})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "email": user["email"],
            "name": user.get("name", "Admin"),
            "role": user.get("role", "admin"),
        },
    }