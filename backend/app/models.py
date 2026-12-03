from datetime import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from app.database import Base


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False)          # HOD | STAFF
    college = Column(String(200), nullable=True)       # staff may belong to another college
    department = Column(String(150), nullable=True)
    designation = Column(String(100), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    token_version = Column(Integer, default=0, nullable=False)
    failed_login_attempts = Column(Integer, default=0, nullable=False)
    locked_until = Column(DateTime, nullable=True)
    must_change_password = Column(Boolean, default=False, nullable=False)
    password_changed_at = Column(DateTime, nullable=True)
    last_login_at = Column(DateTime, nullable=True)
    invite_token = Column(String(64), nullable=True, index=True)   # set until the invited staff sets a password
    invite_sent_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class HodStaff(Base):
    """A HOD's staff list. The same person (any college) can be on several HODs' lists."""
    __tablename__ = "hod_staff"
    id = Column(Integer, primary_key=True)
    hod_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    staff_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    __table_args__ = (UniqueConstraint("hod_id", "staff_id"),)


class Subject(Base):
    __tablename__ = "subjects"
    id = Column(Integer, primary_key=True)
    hod_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    code = Column(String(40), nullable=False)
    name = Column(String(200), nullable=False)
    semester = Column(String(10), nullable=False)
    regulation = Column(String(20), nullable=True)
    degree = Column(String(60), nullable=True)
    __table_args__ = (UniqueConstraint("hod_id", "code"),)


class Assignment(Base):
    """One question paper the HOD asks one staff member to prepare."""
    __tablename__ = "assignments"
    id = Column(Integer, primary_key=True)
    hod_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    staff_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    subject_code = Column(String(40), nullable=False)
    subject_name = Column(String(200), nullable=False)
    paper_name = Column(String(200), nullable=False)
    exam = Column(String(60), nullable=False)           # CAT I, CAT II, Semester ...
    semester = Column(String(10), nullable=True)
    regulation = Column(String(20), nullable=True)
    degree = Column(String(60), nullable=True)
    department = Column(String(150), nullable=True)     # HOD's department
    college = Column(String(200), nullable=True)        # HOD's college (printed on the paper)
    instructions = Column(Text, nullable=True)
    deadline = Column(DateTime, nullable=False)
    status = Column(String(20), default="ASSIGNED", nullable=False, index=True)
    # ASSIGNED -> IN_PROGRESS -> SUBMITTED -> APPROVED | RETURNED (-> SUBMITTED ...) | REJECTED | CANCELLED
    content = Column(Text, nullable=True)               # JSON of the typed paper
    file_path = Column(String(500), nullable=True)      # encrypted uploaded paper
    file_name = Column(String(200), nullable=True)
    mode = Column(String(10), nullable=True)            # TYPED | FILE
    return_note = Column(Text, nullable=True)
    review_marks = Column(Text, nullable=True)           # JSON {path: note} - red-underlined lines
    rounds = Column(Integer, default=0, nullable=False)
    submitted_at = Column(DateTime, nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    hod_opened_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    staff = relationship("User", foreign_keys=[staff_id])
    hod = relationship("User", foreign_keys=[hod_id])


class AppSetting(Base):
    __tablename__ = "app_settings"
    key = Column(String(120), primary_key=True)
    value = Column(Text, nullable=True)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    action = Column(String(60), nullable=False)
    entity_type = Column(String(40), nullable=False)
    entity_id = Column(Integer, nullable=True)
    details = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    user = relationship("User")


class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class PaperVersion(Base):
    """What the staff member sent in each round, with the HOD's decision on it."""
    __tablename__ = "paper_versions"
    id = Column(Integer, primary_key=True)
    assignment_id = Column(Integer, ForeignKey("assignments.id"), nullable=False, index=True)
    round = Column(Integer, nullable=False)
    mode = Column(String(10), nullable=True)
    content = Column(Text, nullable=True)
    file_path = Column(String(500), nullable=True)
    file_name = Column(String(200), nullable=True)
    submitted_at = Column(DateTime, default=datetime.utcnow)
    decision = Column(String(20), nullable=True)       # APPROVED | RETURNED | REJECTED | (None = waiting)
    decision_note = Column(Text, nullable=True)
    marks = Column(Text, nullable=True)
    decided_at = Column(DateTime, nullable=True)


class ChangeRequest(Base):
    """Staff ask the HOD to reopen a paper (MODIFY) or give more time (EXTEND)."""
    __tablename__ = "change_requests"
    id = Column(Integer, primary_key=True)
    assignment_id = Column(Integer, ForeignKey("assignments.id"), nullable=False, index=True)
    staff_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    hod_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    kind = Column(String(10), nullable=False)          # MODIFY | EXTEND
    reason = Column(Text, nullable=False)
    requested_deadline = Column(DateTime, nullable=True)
    status = Column(String(10), default="PENDING", nullable=False, index=True)   # PENDING | APPROVED | REJECTED
    hod_note = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    decided_at = Column(DateTime, nullable=True)
    assignment = relationship("Assignment")
    staff = relationship("User", foreign_keys=[staff_id])


class ReferenceDoc(Base):
    """Syllabus, pattern, guidelines... the HOD shares with every staff member he has assigned papers to."""
    __tablename__ = "reference_docs"
    id = Column(Integer, primary_key=True)
    hod_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_name = Column(String(200), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
