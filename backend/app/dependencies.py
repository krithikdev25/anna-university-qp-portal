from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.database import get_db
from app.auth import decode_access_token
from app.models import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    bad = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Could not validate credentials",
                        headers={"WWW-Authenticate": "Bearer"})
    payload = decode_access_token(token)
    if payload is None:
        raise bad
    email, uid = payload.get("sub"), payload.get("user_id")
    if not email or not isinstance(uid, int):
        raise bad
    user = db.query(User).filter(User.id == uid).first()
    if user is None or user.email != email or user.is_active is False:
        raise bad
    if int(payload.get("ver", -1)) != int(user.token_version or 0):
        raise bad
    return user


def require_hod(u: User = Depends(get_current_user)) -> User:
    if u.role != "HOD":
        raise HTTPException(status_code=403, detail="Only the HOD can do this.")
    return u


def require_staff(u: User = Depends(get_current_user)) -> User:
    if u.role != "STAFF":
        raise HTTPException(status_code=403, detail="Only the assigned staff member can do this.")
    return u
