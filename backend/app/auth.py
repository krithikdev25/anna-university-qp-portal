import os
from datetime import datetime, timedelta
from typing import Optional, Dict, Any
import bcrypt
from jose import JWTError, jwt

from app.config import get_jwt_secret, ACCESS_TOKEN_EXPIRE_MINUTES

# Strong random signing key persisted in backend/secrets (or a strong SECRET_KEY
# env var). The old hard-coded public default is refused.
SECRET_KEY = get_jwt_secret()
ALGORITHM = "HS256"  # pinned: never taken from env/token header (prevents alg confusion)
TOKEN_ISSUER = "qp-portal"
BCRYPT_ROUNDS = 12

def hash_password(password: str) -> str:
    """Hashes plain text password using bcrypt with salt."""
    pwd_bytes = password.encode('utf-8')
    if len(pwd_bytes) > 72:
        pwd_bytes = pwd_bytes[:72]
    salt = bcrypt.gensalt(rounds=BCRYPT_ROUNDS)
    hashed = bcrypt.hashpw(pwd_bytes, salt)
    return hashed.decode('utf-8')

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies plain password against bcrypt hashed password."""
    pwd_bytes = plain_password.encode('utf-8')
    if len(pwd_bytes) > 72:
        pwd_bytes = pwd_bytes[:72]
    hash_bytes = hashed_password.encode('utf-8')
    try:
        return bcrypt.checkpw(pwd_bytes, hash_bytes)
    except Exception:
        return False

def create_access_token(data: Dict[str, Any], expires_delta: Optional[timedelta] = None) -> str:
    """Creates JWT access token with payload data and expiration."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire, "iat": datetime.utcnow(), "iss": TOKEN_ISSUER, "typ": "access"})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    """Decodes JWT access token and returns payload."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM], issuer=TOKEN_ISSUER)
        if payload.get("typ") != "access":
            return None
        return payload
    except JWTError:
        return None


# ---------------------------------------------------------------------------
# Password policy (applies to passwords users choose themselves)
# ---------------------------------------------------------------------------
import re as _re

_COMMON_PASSWORDS = {"password", "password1", "password123", "12345678", "123456789", "qwerty123",
                     "admin123", "welcome1", "srmvec123", "abcd1234", "iloveyou1"}


def password_policy_error(password: str, email: str = "", name: str = "") -> Optional[str]:
    """Returns an error message if the password is too weak, else None."""
    if len(password) < 8:
        return "Password must be at least 8 characters long."
    if len(password) > 128:
        return "Password must be at most 128 characters long."
    if not _re.search(r"[A-Za-z]", password) or not _re.search(r"\d", password):
        return "Password must contain both letters and numbers."
    if password.lower() in _COMMON_PASSWORDS:
        return "This password is too common. Choose a stronger one."
    local = (email or "").split("@")[0].lower()
    if local and len(local) >= 4 and local in password.lower():
        return "Password must not contain your email/login name."
    return None
