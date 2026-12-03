"""HOD: subjects, staff list, paper template, assignments and reviewing the papers staff send back."""
import json
import re
import secrets
from datetime import datetime
from datetime import timedelta
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app import config
from app.auth import hash_password
from app.database import get_db
from app.dependencies import require_hod
from app.models import Assignment, AppSetting, ChangeRequest, HodStaff, PaperVersion, ReferenceDoc, Subject, User
from app.services import qp_paper
from app.services.audit_service import create_notification, log_action
from app.services.mail import send_mail
from app.services.secure_storage import read_plain, safe_display_name, save_upload, secure_download_response

router = APIRouter(prefix="/api/hod", tags=["HOD"])
EXAMS = ["CAT I", "CAT II", "Model Exam", "Semester Exam", "Other"]


# ------------------------------------------------------------------ helpers
def _staff_dict(u: User, extra: Optional[dict] = None) -> dict:
    d = {"id": u.id, "name": u.name, "email": u.email, "college": u.college, "department": u.department,
         "designation": u.designation, "is_active": u.is_active, "pending_invite": bool(u.invite_token),
         "last_login_at": u.last_login_at}
    d.update(extra or {})
    return d


def _link(u: User) -> Optional[str]:
    return f"{config.PUBLIC_URL}/accept/{u.invite_token}" if u.invite_token else None


def _assignment_dict(a: Assignment, detail: bool = False) -> dict:
    now = datetime.utcnow()
    d = {"id": a.id, "paper_name": a.paper_name, "exam": a.exam, "subject_code": a.subject_code,
         "subject_name": a.subject_name, "semester": a.semester, "deadline": a.deadline, "status": a.status,
         "overdue": a.status in ("ASSIGNED", "IN_PROGRESS", "RETURNED") and a.deadline < now,
         "mode": a.mode, "file_name": a.file_name, "rounds": a.rounds, "submitted_at": a.submitted_at,
         "reviewed_at": a.reviewed_at, "created_at": a.created_at, "return_note": a.return_note,
         "staff": _staff_dict(a.staff)}
    if detail:
        d.update({"instructions": a.instructions, "regulation": a.regulation, "degree": a.degree,
                  "content": json.loads(a.content) if a.content else None,
                  "marks": json.loads(a.review_marks) if a.review_marks else {},
                  "invite_link": _link(a.staff)})
    return d


def _own(db: Session, hod: User, aid: int) -> Assignment:
    a = db.query(Assignment).filter(Assignment.id == aid, Assignment.hod_id == hod.id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assignment not found.")
    return a


def _invite(db: Session, hod: User, email: str, name: str = "", college: str = "", department: str = "",
            designation: str = "") -> User:
    """Finds the staff member by e-mail (any college) or creates an invited account."""
    email = email.strip().lower()
    u = db.query(User).filter(User.email == email).first()
    if u:
        if u.role != "STAFF":
            raise HTTPException(status_code=400, detail=f"{email} is a {u.role} account and cannot receive papers.")
        if not u.is_active:
            raise HTTPException(status_code=400, detail=f"{email} has been deactivated.")
    else:
        u = User(name=(name or email.split("@")[0].replace(".", " ").title()).strip(), email=email, role="STAFF",
                 password_hash=hash_password(secrets.token_urlsafe(24)), college=(college or hod.college or "").strip() or None,
                 department=(department or "").strip() or None, designation=(designation or "").strip() or None,
                 invite_token=secrets.token_urlsafe(32), invite_sent_at=datetime.utcnow(), must_change_password=False)
        db.add(u)
        db.flush()
        log_action(db, user_id=hod.id, action="STAFF_INVITED", entity_type="User", entity_id=u.id,
                   details=f"{hod.name} invited {email} ({u.college or 'other college'})")
    if not db.query(HodStaff).filter_by(hod_id=hod.id, staff_id=u.id).first():
        db.add(HodStaff(hod_id=hod.id, staff_id=u.id))
    db.commit()
    db.refresh(u)
    return u


def _mail_assignment(a: Assignment) -> dict:
    u, hod = a.staff, a.hod
    link = _link(u) or f"{config.PUBLIC_URL}/login"
    body = (f"Dear {u.name},\n\n{hod.name} ({hod.department or ''}, {hod.college or ''}) has asked you to prepare a "
            f"question paper.\n\n  Paper    : {a.paper_name}\n  Subject  : {a.subject_code} - {a.subject_name}\n"
            f"  Exam     : {a.exam}\n  Deadline : {a.deadline:%d %b %Y, %I:%M %p}\n"
            + (f"\nInstructions: {a.instructions}\n" if a.instructions else "")
            + (f"\nSet your password and open the assignment here:\n{link}\n" if u.invite_token
               else f"\nSign in to upload it:\n{link}\n")
            + "\nThe paper is typed into (or uploaded to) the portal and is seen only by the HOD.\n\nQP Portal")
    return send_mail(u.email, f"Question paper assignment: {a.paper_name} (due {a.deadline:%d %b})", body)


# ------------------------------------------------------------------ dashboard
@router.get("/dashboard")
def dashboard(hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    rows = db.query(Assignment).filter(Assignment.hod_id == hod.id).all()
    now = datetime.utcnow()
    c = {s: 0 for s in ("ASSIGNED", "IN_PROGRESS", "SUBMITTED", "RETURNED", "APPROVED", "REJECTED", "CANCELLED")}
    for a in rows:
        c[a.status] = c.get(a.status, 0) + 1
    live = [a for a in rows if a.status in ("ASSIGNED", "IN_PROGRESS", "RETURNED")]
    overdue = sum(1 for a in live if a.deadline < now)
    soon = sorted((a for a in live if a.deadline >= now), key=lambda a: a.deadline)[:6]
    by_exam = {}
    for a in rows:
        e = by_exam.setdefault(a.exam, {"exam": a.exam, "total": 0, "approved": 0})
        e["total"] += 1
        e["approved"] += a.status == "APPROVED"
    pending_req = db.query(ChangeRequest).filter_by(hod_id=hod.id, status="PENDING").count()
    outside = db.query(User).join(HodStaff, HodStaff.staff_id == User.id).filter(
        HodStaff.hod_id == hod.id, User.college != hod.college).count()
    return {"counts": c, "overdue": overdue, "total": len(rows), "pending_requests": pending_req,
            "subjects": db.query(Subject).filter_by(hod_id=hod.id).count(),
            "staff": db.query(HodStaff).filter_by(hod_id=hod.id).count(), "outside_staff": outside,
            "due_soon": [_assignment_dict(a) for a in soon], "by_exam": list(by_exam.values()),
            "docs": db.query(ReferenceDoc).filter_by(hod_id=hod.id).count()}


@router.get("/reports")
def reports(hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    """Who has how many papers in which state - a tracking sheet for the HOD (no paper content)."""
    rows = db.query(Assignment).filter(Assignment.hod_id == hod.id).all()
    out = {}
    for a in rows:
        s = out.setdefault(a.staff_id, {"staff": _staff_dict(a.staff), "total": 0, "approved": 0, "pending": 0,
                                         "overdue": 0, "returned_rounds": 0})
        s["total"] += 1
        s["approved"] += a.status == "APPROVED"
        s["pending"] += a.status in ("ASSIGNED", "IN_PROGRESS", "RETURNED", "SUBMITTED")
        s["overdue"] += _assignment_dict(a)["overdue"]
        s["returned_rounds"] += max(0, (a.rounds or 0) - (1 if a.status == "APPROVED" else 0))
    return sorted(out.values(), key=lambda s: -s["total"])


# ------------------------------------------------------------------ subjects
class SubjectIn(BaseModel):
    code: str = Field(..., min_length=2, max_length=40)
    name: str = Field(..., min_length=2, max_length=200)
    semester: str = Field(..., min_length=1, max_length=10)
    regulation: Optional[str] = Field(None, max_length=20)
    degree: Optional[str] = Field(None, max_length=60)


def _subj(s: Subject) -> dict:
    return {"id": s.id, "code": s.code, "name": s.name, "semester": s.semester, "regulation": s.regulation,
            "degree": s.degree}


@router.get("/subjects")
def subjects(hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    rows = db.query(Subject).filter_by(hod_id=hod.id).order_by(Subject.semester, Subject.code).all()
    return [_subj(s) for s in rows]


@router.post("/subjects", status_code=201)
def add_subject(b: SubjectIn, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    code = b.code.strip().upper()
    if db.query(Subject).filter_by(hod_id=hod.id, code=code).first():
        raise HTTPException(status_code=400, detail=f"{code} is already in your subject list.")
    s = Subject(hod_id=hod.id, code=code, name=b.name.strip(), semester=b.semester.strip(),
                regulation=(b.regulation or "").strip() or None, degree=(b.degree or "").strip() or None)
    db.add(s)
    db.commit()
    return _subj(s)


@router.put("/subjects/{sid}")
def edit_subject(sid: int, b: SubjectIn, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    s = db.query(Subject).filter_by(id=sid, hod_id=hod.id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Subject not found.")
    code = b.code.strip().upper()
    if code != s.code and db.query(Subject).filter_by(hod_id=hod.id, code=code).first():
        raise HTTPException(status_code=400, detail=f"{code} is already in your subject list.")
    s.code, s.name, s.semester = code, b.name.strip(), b.semester.strip()
    s.regulation, s.degree = (b.regulation or "").strip() or None, (b.degree or "").strip() or None
    db.commit()
    return _subj(s)


@router.delete("/subjects/{sid}")
def delete_subject(sid: int, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    s = db.query(Subject).filter_by(id=sid, hod_id=hod.id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Subject not found.")
    db.delete(s)      # existing assignments keep their own copy of the subject details
    db.commit()
    return {"ok": True}


# ------------------------------------------------------------------ staff
class StaffIn(BaseModel):
    email: EmailStr
    name: Optional[str] = Field(None, max_length=150)
    college: Optional[str] = Field(None, max_length=200)
    department: Optional[str] = Field(None, max_length=150)
    designation: Optional[str] = Field(None, max_length=100)


@router.get("/staff")
def staff(hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    linked_ids = {r.staff_id for r in db.query(HodStaff).filter_by(hod_id=hod.id)}
    # Include all staff linked to this HOD plus external-college staff stored in DB so HOD can select them by email
    ext_ids = {u.id for u in db.query(User).filter(User.role == "STAFF", User.college != hod.college).all()}
    ids = list(linked_ids | ext_ids)
    users = db.query(User).filter(User.id.in_(ids)).order_by(User.college, User.name).all() if ids else []
    counts = {}
    for a in db.query(Assignment).filter(Assignment.hod_id == hod.id).all():
        c = counts.setdefault(a.staff_id, {"papers": 0, "approved": 0})
        c["papers"] += 1
        c["approved"] += a.status == "APPROVED"
    return [_staff_dict(u, counts.get(u.id, {"papers": 0, "approved": 0})) for u in users]


@router.post("/staff", status_code=201)
def add_staff(b: StaffIn, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    u = _invite(db, hod, b.email, b.name or "", b.college or "", b.department or "", b.designation or "")
    return _staff_dict(u, {"invite_link": _link(u)})


@router.post("/staff/{uid}/invite")
def resend_invite(uid: int, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    if not db.query(HodStaff).filter_by(hod_id=hod.id, staff_id=uid).first():
        raise HTTPException(status_code=404, detail="Staff member not found.")
    u = db.get(User, uid)
    if not u.invite_token:
        raise HTTPException(status_code=400, detail="This person has already set a password.")
    u.invite_token, u.invite_sent_at = secrets.token_urlsafe(32), datetime.utcnow()
    db.commit()
    res = send_mail(u.email, "Your QP Portal invitation",
                    f"Dear {u.name},\n\n{hod.name} has invited you to QP Portal to prepare question papers.\n"
                    f"Set your password here:\n{_link(u)}\n")
    return {"invite_link": _link(u), "mail": res}


@router.delete("/staff/{uid}")
def remove_staff(uid: int, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    link = db.query(HodStaff).filter_by(hod_id=hod.id, staff_id=uid).first()
    if not link:
        raise HTTPException(status_code=404, detail="Staff member not found.")
    if db.query(Assignment).filter(Assignment.hod_id == hod.id, Assignment.staff_id == uid,
                                   Assignment.status.in_(["ASSIGNED", "IN_PROGRESS", "SUBMITTED", "RETURNED"])).first():
        raise HTTPException(status_code=400, detail="This staff member still has open papers. Cancel or finish them first.")
    db.delete(link)
    db.commit()
    return {"ok": True}


# ------------------------------------------------------------------ template
@router.get("/template")
def get_template(hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    f = db.query(AppSetting).filter_by(key=f"qp_template_file:{hod.id}").first()
    return {"template": qp_paper.get_template(db, hod.id), "file": json.loads(f.value)["name"] if f and f.value else None}


@router.put("/template")
def put_template(body: dict, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    t = qp_paper.save_template(db, hod.id, body)
    log_action(db, user_id=hod.id, action="TEMPLATE_UPDATED", entity_type="Template", entity_id=hod.id, details="Edited template")
    return {"template": t}


@router.post("/template/upload")
def upload_template(file: UploadFile = File(...), hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    """Upload the college's Word template; the heading lines and part titles are read from it."""
    path, original = save_upload(file, [".docx"], "templates")
    try:
        t, found = qp_paper.template_from_docx(read_plain(path))
    except Exception:  # noqa: BLE001
        raise HTTPException(status_code=400, detail="Could not read that Word file. Save it as .docx and try again.")
    qp_paper.save_template(db, hod.id, t)
    row = db.query(AppSetting).filter_by(key=f"qp_template_file:{hod.id}").first() or AppSetting(key=f"qp_template_file:{hod.id}")
    row.value = json.dumps({"path": path, "name": original})
    db.add(row)
    db.commit()
    log_action(db, user_id=hod.id, action="TEMPLATE_UPLOADED", entity_type="Template", entity_id=hod.id, details=original)
    return {"template": qp_paper.get_template(db, hod.id), "file": original, "found": found}


@router.get("/template/file")
def template_file(hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    f = db.query(AppSetting).filter_by(key=f"qp_template_file:{hod.id}").first()
    if not f or not f.value:
        raise HTTPException(status_code=404, detail="No template file uploaded yet.")
    d = json.loads(f.value)
    return secure_download_response(d["path"], d["name"])


# ------------------------------------------------------------------ assignments
class AssignIn(BaseModel):
    staff_email: EmailStr
    staff_name: Optional[str] = Field(None, max_length=150)
    staff_college: Optional[str] = Field(None, max_length=200)
    subject_id: Optional[int] = None
    subject_code: Optional[str] = Field(None, max_length=40)
    subject_name: Optional[str] = Field(None, max_length=200)
    semester: Optional[str] = Field(None, max_length=10)
    paper_name: Optional[str] = Field(None, max_length=200)
    exam: str = Field(..., min_length=2, max_length=60)
    deadline: datetime
    instructions: Optional[str] = Field(None, max_length=2000)


@router.get("/assignments")
def list_assignments(status: Optional[str] = None, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    q = db.query(Assignment).filter(Assignment.hod_id == hod.id)
    if status:
        q = q.filter(Assignment.status == status.upper())
    return [_assignment_dict(a) for a in q.order_by(Assignment.created_at.desc()).all()]


@router.post("/assignments", status_code=201)
def create_assignment(b: AssignIn, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    if b.deadline.tzinfo is not None:
        b.deadline = b.deadline.replace(tzinfo=None)
    if b.deadline <= datetime.utcnow():
        raise HTTPException(status_code=400, detail="The deadline must be in the future.")
    subj = db.query(Subject).filter_by(id=b.subject_id, hod_id=hod.id).first() if b.subject_id else None
    code = subj.code if subj else (b.subject_code or "").strip().upper()
    name = subj.name if subj else (b.subject_name or "").strip()
    if not code or not name:
        raise HTTPException(status_code=400, detail="Choose a subject, or type its code and name.")
    u = _invite(db, hod, b.staff_email, b.staff_name or "", b.staff_college or "")
    a = Assignment(hod_id=hod.id, staff_id=u.id, subject_code=code, subject_name=name,
                   paper_name=(b.paper_name or f"{b.exam} - {name}").strip(), exam=b.exam.strip(),
                   semester=(subj.semester if subj else (b.semester or "")) or None,
                   regulation=subj.regulation if subj else None, degree=subj.degree if subj else None,
                   department=hod.department, college=hod.college, instructions=(b.instructions or "").strip() or None,
                   deadline=b.deadline)
    db.add(a)
    db.commit()
    db.refresh(a)
    log_action(db, user_id=hod.id, action="PAPER_ASSIGNED", entity_type="Assignment", entity_id=a.id,
               details=f"{a.paper_name} ({code}) assigned to {u.email}")
    create_notification(db, user_id=u.id, title="New question paper assigned",
                        message=f"{hod.name} assigned you {a.paper_name} ({code}). Deadline {a.deadline:%d %b %Y}.")
    mail = _mail_assignment(a)
    return {**_assignment_dict(a, True), "mail": mail}


@router.get("/assignments/{aid}")
def get_assignment(aid: int, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    a = _own(db, hod, aid)
    if a.status in ("SUBMITTED", "APPROVED", "RETURNED") and not a.hod_opened_at:
        a.hod_opened_at = datetime.utcnow()
        db.commit()
    return _assignment_dict(a, True)


@router.get("/assignments/{aid}/file")
def download_file(aid: int, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    """The HOD opens the file the staff member uploaded (typed papers are viewed in the portal)."""
    a = _own(db, hod, aid)
    if not a.file_path or a.mode != "FILE" or a.status == "ASSIGNED":
        raise HTTPException(status_code=404, detail="No uploaded file for this paper.")
    log_action(db, user_id=hod.id, action="PAPER_FILE_OPENED", entity_type="Assignment", entity_id=a.id, details=a.file_name)
    return secure_download_response(a.file_path, a.file_name or "question_paper")


class NoteIn(BaseModel):
    note: Optional[str] = Field(None, max_length=2000)
    marks: Optional[dict] = None          # {"a:0": "reword", "b:1:a:0": "CO missing"} - lines to underline in red


def _decide(db: Session, a: Assignment, decision: str, note: Optional[str], marks: Optional[dict]):
    v = db.query(PaperVersion).filter_by(assignment_id=a.id, round=a.rounds).first()
    if v:
        v.decision, v.decision_note, v.decided_at = decision, note, datetime.utcnow()
        v.marks = json.dumps(marks) if marks else None
    a.reviewed_at = datetime.utcnow()


@router.put("/assignments/{aid}/marks")
def save_marks(aid: int, b: NoteIn, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    a = _own(db, hod, aid)
    if a.status != "SUBMITTED":
        raise HTTPException(status_code=400, detail="Only a submitted paper can be marked.")
    a.review_marks = json.dumps({k: str(v)[:300] for k, v in (b.marks or {}).items() if k.startswith(("a:", "b:"))})
    db.commit()
    return {"marks": json.loads(a.review_marks)}


@router.post("/assignments/{aid}/approve")
def approve(aid: int, b: NoteIn, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    a = _own(db, hod, aid)
    if a.status != "SUBMITTED":
        raise HTTPException(status_code=400, detail="Only a submitted paper can be approved.")
    a.status, a.return_note, a.review_marks = "APPROVED", None, None
    _decide(db, a, "APPROVED", (b.note or "").strip() or None, None)
    db.commit()
    log_action(db, user_id=hod.id, action="PAPER_APPROVED", entity_type="Assignment", entity_id=a.id, details=a.paper_name)
    create_notification(db, user_id=a.staff_id, title="Paper approved", message=f"{hod.name} approved {a.paper_name}." + (f" Note: {b.note}" if b.note else ""))
    return _assignment_dict(a, True)


@router.post("/assignments/{aid}/return")
def send_back(aid: int, b: NoteIn, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    """Request changes: the staff member sees the underlined lines and the note, corrects and sends again."""
    a = _own(db, hod, aid)
    if a.status != "SUBMITTED":
        raise HTTPException(status_code=400, detail="Only a submitted paper can be returned.")
    marks = {k: str(v)[:300] for k, v in (b.marks or {}).items()}
    if not (b.note or "").strip() and not marks:
        raise HTTPException(status_code=400, detail="Write what must change, or mark the lines to correct.")
    note = (b.note or "").strip() or f"{len(marks)} line(s) need changes - see the red marks."
    a.status, a.return_note, a.review_marks = "RETURNED", note, json.dumps(marks) if marks else None
    _decide(db, a, "RETURNED", note, marks)
    db.commit()
    log_action(db, user_id=hod.id, action="PAPER_RETURNED", entity_type="Assignment", entity_id=a.id, details=note[:200])
    create_notification(db, user_id=a.staff_id, title="Changes needed", message=f"{a.paper_name}: {note}")
    send_mail(a.staff.email, f"Changes needed: {a.paper_name}",
              f"Dear {a.staff.name},\n\n{hod.name} returned {a.paper_name}.\n\n{note}\n\nSign in to correct it: {config.PUBLIC_URL}/login\n")
    return _assignment_dict(a, True)


@router.post("/assignments/{aid}/reject")
def reject(aid: int, b: NoteIn, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    """Final rejection - the paper is not usable. The HOD can then reassign it."""
    a = _own(db, hod, aid)
    if a.status != "SUBMITTED":
        raise HTTPException(status_code=400, detail="Only a submitted paper can be rejected.")
    if not (b.note or "").strip():
        raise HTTPException(status_code=400, detail="Give the reason for rejecting.")
    a.status, a.return_note, a.review_marks = "REJECTED", b.note.strip(), None
    _decide(db, a, "REJECTED", a.return_note, None)
    db.commit()
    log_action(db, user_id=hod.id, action="PAPER_REJECTED", entity_type="Assignment", entity_id=a.id, details=a.return_note[:200])
    create_notification(db, user_id=a.staff_id, title="Paper rejected", message=f"{a.paper_name}: {a.return_note}")
    return _assignment_dict(a, True)


@router.get("/assignments/{aid}/versions")
def versions(aid: int, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    _own(db, hod, aid)
    vs = db.query(PaperVersion).filter_by(assignment_id=aid).order_by(PaperVersion.round).all()
    return [{"id": v.id, "round": v.round, "mode": v.mode, "file_name": v.file_name, "submitted_at": v.submitted_at,
             "decision": v.decision, "decision_note": v.decision_note, "decided_at": v.decided_at,
             "marks": json.loads(v.marks) if v.marks else {}, "content": json.loads(v.content) if v.content else None} for v in vs]


# ------------------------------------------------------------------ change requests
def _req_dict(r: ChangeRequest) -> dict:
    return {"id": r.id, "kind": r.kind, "reason": r.reason, "requested_deadline": r.requested_deadline, "status": r.status,
            "hod_note": r.hod_note, "created_at": r.created_at, "decided_at": r.decided_at,
            "assignment": {"id": r.assignment.id, "paper_name": r.assignment.paper_name, "subject_code": r.assignment.subject_code,
                           "status": r.assignment.status, "deadline": r.assignment.deadline},
            "staff": {"id": r.staff.id, "name": r.staff.name, "email": r.staff.email, "college": r.staff.college}}


@router.get("/requests")
def requests_list(hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    rows = db.query(ChangeRequest).filter_by(hod_id=hod.id).order_by(ChangeRequest.status.desc(), ChangeRequest.created_at.desc()).all()
    return [_req_dict(r) for r in rows]


@router.post("/requests/{rid}/approve")
def approve_request(rid: int, b: NoteIn, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    r = db.query(ChangeRequest).filter_by(id=rid, hod_id=hod.id, status="PENDING").first()
    if not r:
        raise HTTPException(status_code=404, detail="Request not found or already decided.")
    a = r.assignment
    new_dl = r.requested_deadline if r.requested_deadline and r.requested_deadline > datetime.utcnow() else datetime.utcnow() + timedelta(days=3)
    if a.status in ("CANCELLED", "REJECTED"):
        raise HTTPException(status_code=400, detail="This assignment is closed.")
    a.deadline = max(a.deadline, new_dl) if r.kind == "EXTEND" else new_dl
    if r.kind == "MODIFY":
        a.status, a.return_note, a.review_marks = "RETURNED", f"Reopened at your request: {r.reason}", None
    r.status, r.hod_note, r.decided_at = "APPROVED", (b.note or "").strip() or None, datetime.utcnow()
    db.commit()
    log_action(db, user_id=hod.id, action="REQUEST_APPROVED", entity_type="Assignment", entity_id=a.id, details=f"{r.kind}: {r.reason[:120]}")
    create_notification(db, user_id=r.staff_id, title="Your request was approved",
                        message=f"{a.paper_name}: " + ("reopened for changes" if r.kind == "MODIFY" else "deadline extended") + f", due {a.deadline:%d %b %Y, %I:%M %p}.")
    return _req_dict(r)


@router.post("/requests/{rid}/reject")
def reject_request(rid: int, b: NoteIn, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    r = db.query(ChangeRequest).filter_by(id=rid, hod_id=hod.id, status="PENDING").first()
    if not r:
        raise HTTPException(status_code=404, detail="Request not found or already decided.")
    r.status, r.hod_note, r.decided_at = "REJECTED", (b.note or "").strip() or None, datetime.utcnow()
    db.commit()
    log_action(db, user_id=hod.id, action="REQUEST_REJECTED", entity_type="Assignment", entity_id=r.assignment_id, details=r.reason[:120])
    create_notification(db, user_id=r.staff_id, title="Your request was declined",
                        message=f"{r.assignment.paper_name}: {r.hod_note or 'The HOD declined the request.'}")
    return _req_dict(r)


# ------------------------------------------------------------------ reference documents
@router.get("/docs")
def docs(hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    rows = db.query(ReferenceDoc).filter_by(hod_id=hod.id).order_by(ReferenceDoc.created_at.desc()).all()
    return [{"id": d.id, "title": d.title, "file_name": d.file_name, "created_at": d.created_at} for d in rows]


@router.post("/docs", status_code=201)
def add_doc(title: str = Form(...), file: UploadFile = File(...), hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    path, original = save_upload(file, [".pdf", ".docx", ".doc", ".xlsx", ".xls", ".pptx", ".txt"], "reference")
    d = ReferenceDoc(hod_id=hod.id, title=title.strip()[:200] or original, file_path=path, file_name=original)
    db.add(d)
    db.commit()
    for sid in {a.staff_id for a in db.query(Assignment).filter_by(hod_id=hod.id)}:
        create_notification(db, user_id=sid, title="New reference document", message=f"{hod.name} shared “{d.title}”.")
    db.commit()
    return {"id": d.id, "title": d.title, "file_name": d.file_name}


@router.delete("/docs/{did}")
def delete_doc(did: int, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    d = db.query(ReferenceDoc).filter_by(id=did, hod_id=hod.id).first()
    if not d:
        raise HTTPException(status_code=404, detail="Document not found.")
    db.delete(d)
    db.commit()
    return {"ok": True}


class DeadlineIn(BaseModel):
    deadline: datetime


@router.put("/assignments/{aid}/deadline")
def extend(aid: int, b: DeadlineIn, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    a = _own(db, hod, aid)
    if a.status in ("APPROVED", "CANCELLED", "REJECTED"):
        raise HTTPException(status_code=400, detail="This assignment is closed.")
    if b.deadline <= datetime.utcnow():
        raise HTTPException(status_code=400, detail="The new deadline must be in the future.")
    a.deadline = b.deadline
    db.commit()
    create_notification(db, user_id=a.staff_id, title="Deadline changed", message=f"{a.paper_name} is now due {a.deadline:%d %b %Y, %I:%M %p}.")
    return _assignment_dict(a, True)


@router.post("/assignments/{aid}/cancel")
def cancel(aid: int, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    a = _own(db, hod, aid)
    if a.status in ("APPROVED", "CANCELLED"):
        raise HTTPException(status_code=400, detail="This assignment is already closed.")
    a.status = "CANCELLED"
    db.commit()
    log_action(db, user_id=hod.id, action="ASSIGNMENT_CANCELLED", entity_type="Assignment", entity_id=a.id, details=a.paper_name)
    create_notification(db, user_id=a.staff_id, title="Assignment cancelled", message=f"{a.paper_name} was cancelled by the HOD.")
    return _assignment_dict(a, True)


class ReassignIn(BaseModel):
    staff_email: EmailStr
    staff_name: Optional[str] = None
    staff_college: Optional[str] = None


@router.post("/assignments/{aid}/reassign")
def reassign(aid: int, b: ReassignIn, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    a = _own(db, hod, aid)
    if a.status in ("APPROVED", "CANCELLED", "SUBMITTED"):
        raise HTTPException(status_code=400, detail="Only an unfinished or rejected paper can be moved to another staff member.")
    u = _invite(db, hod, b.staff_email, b.staff_name or "", b.staff_college or "")
    old = a.staff_id
    a.staff_id, a.status, a.content, a.file_path, a.file_name, a.mode, a.return_note, a.review_marks = u.id, "ASSIGNED", None, None, None, None, None, None
    db.commit()
    db.refresh(a)
    create_notification(db, user_id=old, title="Assignment moved", message=f"{a.paper_name} was given to someone else.")
    create_notification(db, user_id=u.id, title="New question paper assigned", message=f"{a.paper_name} ({a.subject_code}), due {a.deadline:%d %b %Y}.")
    return {**_assignment_dict(a, True), "mail": _mail_assignment(a)}


@router.post("/assignments/{aid}/resend")
def resend(aid: int, hod: User = Depends(require_hod), db: Session = Depends(get_db)):
    a = _own(db, hod, aid)
    return {"mail": _mail_assignment(a), "invite_link": _link(a.staff)}
