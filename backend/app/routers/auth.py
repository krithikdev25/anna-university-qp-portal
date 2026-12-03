import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.schemas import UserLogin, Token, UserResponse, PasswordChange, AcceptInvite
from app.auth import hash_password, verify_password, create_access_token, password_policy_error
from app.config import MAX_FAILED_LOGINS, LOCKOUT_MINUTES, AUTH_RATE_LIMIT
from app.dependencies import get_current_user
from app.services.audit_service import log_action

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


# Used so that "unknown email" takes as long as "wrong password" (no user enumeration by timing)
_DUMMY_HASH = hash_password("timing-equaliser-not-a-real-password")

# ---------------------------------------------------------------------------
# Per-IP rate limiting for authentication endpoints (brute-force protection)
# ---------------------------------------------------------------------------
_RATE_WINDOW_SECONDS = 300
_RATE_MAX_ATTEMPTS = AUTH_RATE_LIMIT
_attempts = defaultdict(deque)
_attempts_lock = threading.Lock()


def _rate_limit(request: Request, bucket: str):
    ip = request.client.host if request.client else "unknown"
    key = f"{bucket}:{ip}"
    now = time.monotonic()
    with _attempts_lock:
        q = _attempts[key]
        while q and now - q[0] > _RATE_WINDOW_SECONDS:
            q.popleft()
        if len(q) >= _RATE_MAX_ATTEMPTS:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many attempts from this device. Please wait a few minutes and try again.",
            )
        q.append(now)


def issue_token(user: User) -> str:
    return create_access_token(data={
        "sub": user.email,
        "role": user.role,
        "user_id": user.id,
        "ver": int(user.token_version or 0),
    })


@router.post("/login", response_model=Token)
def login(credentials: UserLogin, request: Request, db: Session = Depends(get_db)):
    """Authenticates user and returns a JWT. Locks the account after repeated failures."""
    _rate_limit(request, "login")
    generic_error = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    user = db.query(User).filter(User.email == credentials.email.lower()).first()
    if user is None:
        verify_password(credentials.password, _DUMMY_HASH)
        raise generic_error

    now = datetime.utcnow()
    if user.locked_until and user.locked_until > now:
        minutes = max(1, int((user.locked_until - now).total_seconds() // 60) + 1)
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail=f"Account temporarily locked after too many failed attempts. Try again in {minutes} minute(s) or ask the HOD to reset your password.",
        )

    if not verify_password(credentials.password, user.password_hash):
        user.failed_login_attempts = int(user.failed_login_attempts or 0) + 1
        locked = user.failed_login_attempts >= MAX_FAILED_LOGINS
        if locked:
            user.locked_until = now + timedelta(minutes=LOCKOUT_MINUTES)
            user.failed_login_attempts = 0
        db.commit()
        log_action(
            db, user_id=user.id,
            action="LOGIN_LOCKED" if locked else "LOGIN_FAILED",
            entity_type="User",
            entity_id=user.id,
            details=f"Failed login for {user.email} from {request.client.host if request.client else 'unknown'}"
                    + (f" - account locked for {LOCKOUT_MINUTES} minutes" if locked else "")
        )
        raise generic_error

    if user.is_active is False:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                            detail="This account has been deactivated. Please contact the HOD.")

    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login_at = now
    db.commit()
    db.refresh(user)

    log_action(
        db, user_id=user.id,
        action="USER_LOGIN",
        entity_type="User",
        entity_id=user.id,
        details=f"User {user.email} logged in successfully"
    )
    return Token(access_token=issue_token(user), token_type="bearer", user=user)



class ProfileUpdate(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    department: Optional[str] = Field(None, max_length=150)
    designation: Optional[str] = Field(None, max_length=100)
    college: Optional[str] = Field(None, max_length=200)


@router.put("/profile", response_model=UserResponse)
def update_profile(
    body: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Updates the user's display name (and department/college if provided)."""
    current_user.name = body.name.strip()
    if body.department is not None and body.department.strip():
        current_user.department = body.department.strip()
    if body.designation is not None and body.designation.strip():
        current_user.designation = body.designation.strip()
    if body.college is not None and body.college.strip() and current_user.role == "STAFF":
        current_user.college = body.college.strip()
    db.commit()
    db.refresh(current_user)
    log_action(
        db, user_id=current_user.id,
        action="PROFILE_UPDATED",
        entity_type="User",
        entity_id=current_user.id,
        details=f"Updated profile name to {current_user.name}"
    )
    return current_user


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    """Returns profile information for authenticated user."""
    return current_user


@router.post("/change-password")
def change_password(
    pwd_data: PasswordChange,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Changes the password (strong-password policy enforced) and revokes all
    other sessions. Returns a fresh token for the current session.
    """
    _rate_limit(request, "change-password")
    if not verify_password(pwd_data.old_password, current_user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Incorrect old password.")
    if pwd_data.old_password == pwd_data.new_password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="New password must be different from the old password.")
    err = password_policy_error(pwd_data.new_password, current_user.email, current_user.name)
    if err:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=err)

    current_user.password_hash = hash_password(pwd_data.new_password)
    current_user.must_change_password = False
    current_user.password_changed_at = datetime.utcnow()
    current_user.token_version = int(current_user.token_version or 0) + 1
    db.commit()
    db.refresh(current_user)

    log_action(
        db, user_id=current_user.id,
        action="PASSWORD_CHANGED",
        entity_type="User",
        entity_id=current_user.id,
        details="User password updated successfully (other sessions signed out)"
    )
    return {
        "message": "Password updated successfully.",
        "access_token": issue_token(current_user),
        "user": UserResponse.model_validate(current_user).model_dump(mode="json"),
    }


@router.get("/invite/{token}")
def invite_info(token: str, request: Request, db: Session = Depends(get_db)):
    """Lets the invitation page show who is being invited (and for which HOD's paper)."""
    _rate_limit(request, "invite")
    u = db.query(User).filter(User.invite_token == token, User.is_active == True).first()  # noqa: E712
    if not u:
        raise HTTPException(status_code=404, detail="This invitation link is not valid any more.")
    return {"name": u.name, "email": u.email, "college": u.college}


@router.post("/accept-invite", response_model=Token)
def accept_invite(body: AcceptInvite, request: Request, db: Session = Depends(get_db)):
    """Invited staff set their own password once and are signed in."""
    _rate_limit(request, "invite")
    u = db.query(User).filter(User.invite_token == body.token, User.is_active == True).first()  # noqa: E712
    if not u:
        raise HTTPException(status_code=404, detail="This invitation link is not valid any more.")
    err = password_policy_error(body.password, u.email, body.name or u.name)
    if err:
        raise HTTPException(status_code=400, detail=err)
    if body.name and body.name.strip():
        u.name = body.name.strip()
    u.password_hash = hash_password(body.password)
    u.invite_token = None
    u.must_change_password = False
    u.password_changed_at = datetime.utcnow()
    u.token_version = int(u.token_version or 0) + 1
    u.last_login_at = datetime.utcnow()
    db.commit()
    db.refresh(u)
    log_action(db, user_id=u.id, action="INVITE_ACCEPTED", entity_type="User", entity_id=u.id,
               details=f"{u.email} activated the account from an invitation")
    return Token(access_token=issue_token(u), token_type="bearer", user=u)


@router.get("/demo")
def demo_accounts(db: Session = Depends(get_db)):
    """Accounts behind the one-click demo buttons (only when not running in production)."""
    from app.config import IS_PRODUCTION
    from app.models import Assignment
    if IS_PRODUCTION:
        raise HTTPException(status_code=404, detail="Not found.")
    hod = db.query(User).filter(User.role == "HOD", User.department.like("Artificial%")).first() or db.query(User).filter(User.role == "HOD").first()
    staff = None
    if hod:
        a = db.query(Assignment).filter(Assignment.hod_id == hod.id, Assignment.status == "RETURNED").first() \
            or db.query(Assignment).filter(Assignment.hod_id == hod.id).first()
        staff = a.staff if a else None
    ext = db.query(User).filter(User.college != (hod.college if hod else ""), User.role == "STAFF").first()
    f = lambda u, label: {"label": label, "email": u.email, "name": u.name} if u else None  # noqa: E731
    return {"password": "Demo@Pass1234", "accounts": [x for x in (f(hod, "HOD"), f(staff, "Staff · same college"), f(ext, "Staff · other college")) if x]}
