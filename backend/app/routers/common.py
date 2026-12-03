from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import Assignment, AuditLog, Notification, ReferenceDoc, User
from app.services.secure_storage import secure_download_response

router = APIRouter(prefix="/api", tags=["Common"])


@router.get("/notifications")
def notifications(u: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Notification).filter_by(user_id=u.id).order_by(Notification.created_at.desc()).limit(100).all()
    return {"unread": sum(1 for n in rows if not n.is_read),
            "items": [{"id": n.id, "title": n.title, "message": n.message, "is_read": n.is_read, "created_at": n.created_at} for n in rows]}


@router.post("/notifications/read-all")
def read_all(u: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(Notification).filter_by(user_id=u.id, is_read=False).update({"is_read": True})
    db.commit()
    return {"ok": True}


@router.get("/history")
def history(u: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(AuditLog).filter_by(user_id=u.id).order_by(AuditLog.created_at.desc()).limit(200).all()
    return [{"id": r.id, "action": r.action, "details": r.details, "created_at": r.created_at} for r in rows]


@router.get("/docs/{did}/file")
def doc_file(did: int, u: User = Depends(get_current_user), db: Session = Depends(get_db)):
    d = db.get(ReferenceDoc, did)
    ok = d and (d.hod_id == u.id or db.query(Assignment).filter_by(staff_id=u.id, hod_id=d.hod_id).first())
    if not ok:
        raise HTTPException(status_code=404, detail="Document not found.")
    return secure_download_response(d.file_path, d.file_name)
