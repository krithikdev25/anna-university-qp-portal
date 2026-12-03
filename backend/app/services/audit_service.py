from typing import Optional
from sqlalchemy.orm import Session
from app.models import AuditLog, Notification

def log_action(
    db: Session,
    user_id: Optional[int],
    action: str,
    entity_type: str,
    entity_id: Optional[int] = None,
    details: Optional[str] = None
) -> AuditLog:
    """Creates a persistent audit log entry."""
    log = AuditLog(
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return log

def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str
) -> Notification:
    """Creates a user notification."""
    notif = Notification(
        user_id=user_id,
        title=title,
        message=message
    )
    db.add(notif)
    db.commit()
    db.refresh(notif)
    return notif
