"""Staff (same or another college): see the assignments sent to their e-mail, type or upload the paper."""
import json
from datetime import datetime

from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_staff
from app.models import Assignment, ChangeRequest, HodStaff, PaperVersion, ReferenceDoc, User
from app.services import qp_paper
from app.services.audit_service import create_notification, log_action
from app.services.secure_storage import save_upload

router = APIRouter(prefix="/api/staff", tags=["Staff"])
EDITABLE = ("ASSIGNED", "IN_PROGRESS", "RETURNED")


def _brief(a: Assignment) -> dict:
    return {"id": a.id, "paper_name": a.paper_name, "exam": a.exam, "subject_code": a.subject_code,
            "subject_name": a.subject_name, "deadline": a.deadline, "status": a.status, "mode": a.mode,
            "overdue": a.status in EDITABLE and a.deadline < datetime.utcnow(), "return_note": a.return_note,
            "hod": {"name": a.hod.name, "department": a.hod.department, "college": a.hod.college},
            "submitted_at": a.submitted_at, "file_name": a.file_name}


def _mine(db: Session, u: User, aid: int) -> Assignment:
    a = db.query(Assignment).filter(Assignment.id == aid, Assignment.staff_id == u.id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assignment not found.")
    return a


def _open(a: Assignment):
    if a.status not in EDITABLE:
        raise HTTPException(status_code=400, detail="This paper is not open for changes now.")
    if a.deadline < datetime.utcnow():
        raise HTTPException(status_code=400, detail="The deadline has passed. Ask the HOD to extend it.")


@router.get("/assignments")
def mine(u: User = Depends(require_staff), db: Session = Depends(get_db)):
    rows = db.query(Assignment).filter(Assignment.staff_id == u.id, Assignment.status != "CANCELLED") \
        .order_by(Assignment.deadline).all()
    return [_brief(a) for a in rows]


@router.get("/assignments/{aid}")
def one(aid: int, u: User = Depends(require_staff), db: Session = Depends(get_db)):
    a = _mine(db, u, aid)
    content = json.loads(a.content) if a.content else qp_paper.initial_content(qp_paper.get_template(db, a.hod_id), a)
    pend = db.query(ChangeRequest).filter_by(assignment_id=a.id, status="PENDING").first()
    vs = db.query(PaperVersion).filter_by(assignment_id=a.id).order_by(PaperVersion.round).all()
    return {**_brief(a), "instructions": a.instructions, "semester": a.semester, "regulation": a.regulation,
            "content": content, "editable": a.status in EDITABLE and a.deadline >= datetime.utcnow(),
            "marks": json.loads(a.review_marks) if a.review_marks else {}, "pending_request": bool(pend),
            "versions": [{"round": v.round, "submitted_at": v.submitted_at, "decision": v.decision,
                          "decision_note": v.decision_note, "decided_at": v.decided_at, "mode": v.mode, "file_name": v.file_name} for v in vs]}


@router.put("/assignments/{aid}/paper")
def save(aid: int, body: dict, u: User = Depends(require_staff), db: Session = Depends(get_db)):
    a = _mine(db, u, aid)
    _open(a)
    a.content = json.dumps(qp_paper.clean_content(body))
    a.mode = "TYPED"
    if a.status == "ASSIGNED":
        a.status = "IN_PROGRESS"
    db.commit()
    return {"saved": True, "filled": qp_paper.is_filled(json.loads(a.content))}


@router.post("/assignments/{aid}/upload")
def upload(aid: int, file: UploadFile = File(...), u: User = Depends(require_staff), db: Session = Depends(get_db)):
    a = _mine(db, u, aid)
    _open(a)
    path, original = save_upload(file, [".docx", ".doc", ".pdf"], "papers")
    a.file_path, a.file_name, a.mode = path, original, "FILE"
    if a.status == "ASSIGNED":
        a.status = "IN_PROGRESS"
    db.commit()
    log_action(db, user_id=u.id, action="PAPER_FILE_UPLOADED", entity_type="Assignment", entity_id=a.id, details=original)
    return {"file_name": original}


@router.post("/assignments/{aid}/submit")
def submit(aid: int, u: User = Depends(require_staff), db: Session = Depends(get_db)):
    a = _mine(db, u, aid)
    _open(a)
    if a.mode == "FILE":
        if not a.file_path:
            raise HTTPException(status_code=400, detail="Upload the paper first.")
    elif a.mode == "TYPED" and a.content:
        if not qp_paper.is_filled(json.loads(a.content)):
            raise HTTPException(status_code=400, detail="Fill in every question of Part A and Part B before sending.")
    else:
        raise HTTPException(status_code=400, detail="Type the paper or upload a file first.")
    a.status, a.submitted_at, a.rounds, a.return_note, a.review_marks = "SUBMITTED", datetime.utcnow(), (a.rounds or 0) + 1, None, None
    db.add(PaperVersion(assignment_id=a.id, round=a.rounds, mode=a.mode, content=a.content if a.mode == "TYPED" else None,
                        file_path=a.file_path if a.mode == "FILE" else None, file_name=a.file_name if a.mode == "FILE" else None,
                        submitted_at=a.submitted_at))
    db.commit()
    log_action(db, user_id=u.id, action="PAPER_SUBMITTED", entity_type="Assignment", entity_id=a.id, details=a.paper_name)
    create_notification(db, user_id=a.hod_id, title="Question paper received",
                        message=f"{u.name} sent {a.paper_name} ({a.subject_code}).")
    return _brief(a)


@router.get("/dashboard")
def dashboard(u: User = Depends(require_staff), db: Session = Depends(get_db)):
    rows = db.query(Assignment).filter(Assignment.staff_id == u.id, Assignment.status != "CANCELLED").all()
    now = datetime.utcnow()
    c = {}
    for a in rows:
        c[a.status] = c.get(a.status, 0) + 1
    todo = sorted((a for a in rows if a.status in EDITABLE), key=lambda a: a.deadline)
    return {"counts": c, "total": len(rows), "overdue": sum(1 for a in todo if a.deadline < now),
            "todo": [_brief(a) for a in todo[:6]], "returned": [_brief(a) for a in rows if a.status == "RETURNED"],
            "pending_requests": db.query(ChangeRequest).filter_by(staff_id=u.id, status="PENDING").count(),
            "hods": sorted({a.hod.name for a in rows})}


class RequestIn(BaseModel):
    kind: str = Field(..., pattern="^(MODIFY|EXTEND)$")
    reason: str = Field(..., min_length=5, max_length=2000)
    requested_deadline: Optional[datetime] = None


@router.post("/assignments/{aid}/requests", status_code=201)
def apply_for_change(aid: int, b: RequestIn, u: User = Depends(require_staff), db: Session = Depends(get_db)):
    """Apply to the HOD: reopen an already sent / approved paper, or extend the deadline."""
    a = _mine(db, u, aid)
    if a.status in ("CANCELLED", "REJECTED"):
        raise HTTPException(status_code=400, detail="This assignment is closed.")
    if b.kind == "MODIFY" and a.status not in ("SUBMITTED", "APPROVED"):
        raise HTTPException(status_code=400, detail="You can edit this paper yourself - changes can be requested only after it was sent.")
    if b.kind == "EXTEND" and a.status not in EDITABLE:
        raise HTTPException(status_code=400, detail="Only a paper you still have to send can get more time.")
    if b.kind == "EXTEND" and (not b.requested_deadline or b.requested_deadline <= datetime.utcnow()):
        raise HTTPException(status_code=400, detail="Give the new deadline you need (in the future).")
    if db.query(ChangeRequest).filter_by(assignment_id=a.id, status="PENDING").first():
        raise HTTPException(status_code=400, detail="You already have a pending request for this paper.")
    r = ChangeRequest(assignment_id=a.id, staff_id=u.id, hod_id=a.hod_id, kind=b.kind, reason=b.reason.strip(),
                      requested_deadline=b.requested_deadline)
    db.add(r)
    db.commit()
    log_action(db, user_id=u.id, action="CHANGE_REQUESTED", entity_type="Assignment", entity_id=a.id, details=f"{b.kind}: {b.reason[:150]}")
    create_notification(db, user_id=a.hod_id, title="Staff request",
                        message=f"{u.name} asked to {'reopen' if b.kind == 'MODIFY' else 'extend'} {a.paper_name}: {b.reason[:120]}")
    return {"id": r.id, "status": r.status}


@router.get("/requests")
def my_requests(u: User = Depends(require_staff), db: Session = Depends(get_db)):
    rows = db.query(ChangeRequest).filter_by(staff_id=u.id).order_by(ChangeRequest.created_at.desc()).all()
    return [{"id": r.id, "kind": r.kind, "reason": r.reason, "requested_deadline": r.requested_deadline, "status": r.status,
             "hod_note": r.hod_note, "created_at": r.created_at, "decided_at": r.decided_at,
             "paper_name": r.assignment.paper_name, "subject_code": r.assignment.subject_code, "assignment_id": r.assignment_id} for r in rows]


@router.delete("/requests/{rid}")
def withdraw(rid: int, u: User = Depends(require_staff), db: Session = Depends(get_db)):
    r = db.query(ChangeRequest).filter_by(id=rid, staff_id=u.id, status="PENDING").first()
    if not r:
        raise HTTPException(status_code=404, detail="Request not found.")
    db.delete(r)
    db.commit()
    return {"ok": True}


@router.get("/docs")
def reference_docs(u: User = Depends(require_staff), db: Session = Depends(get_db)):
    hod_ids = {a.hod_id for a in db.query(Assignment).filter_by(staff_id=u.id)}
    rows = db.query(ReferenceDoc).filter(ReferenceDoc.hod_id.in_(hod_ids)).order_by(ReferenceDoc.created_at.desc()).all() if hod_ids else []
    return [{"id": d.id, "title": d.title, "file_name": d.file_name, "created_at": d.created_at,
             "hod": db.get(User, d.hod_id).name} for d in rows]
