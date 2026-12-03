import csv
import json
import os
from contextlib import asynccontextmanager
from datetime import datetime, timedelta

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.auth import hash_password
from app.config import CORS_ORIGINS, IS_PRODUCTION
from app.database import SessionLocal, backup_database, init_db
from app.models import Assignment, ChangeRequest, HodStaff, PaperVersion, ReferenceDoc, Subject, User
from app.routers import auth, common, hod, staff
from app.services import qp_paper
from app.services.secure_storage import store_encrypted

DATA = os.path.join(os.path.dirname(__file__), "data")
DEMO_PASSWORD = "Demo@Pass1234"


def seed():
    """Anna University Multi-College & Multi-Campus Demo Data:
    - 14 Institutions (SRM Valliammai, Panimalar, Saveetha, REC, RIT, JIT, Prince, Easwari,
      Sri Sairam, AU Regional Campuses Coimbatore/Madurai/Tirunelveli, CEG, MIT)
    - All 11 R2021 departments per college (154 HODs + 495 Faculty)
    - Cleaned R2021 syllabus (with 2-paper Open Elective selection) & full review workflow papers
    """
    db = SessionLocal()
    try:
        if db.query(User).first():
            return

        cur = json.load(open(os.path.join(DATA, "curriculum_r2021.json"), encoding="utf-8"))["departments"]
        rows = list(csv.DictReader(open(os.path.join(DATA, "college_logins.csv"), encoding="utf-8")))
        pw = hash_password(DEMO_PASSWORD)

        hods_by_clg_dept = {}
        all_hods = []
        for r in rows:
            if r["role"] != "HOD":
                continue
            u = User(
                name=r["name"],
                email=r["email"].strip().lower(),
                password_hash=pw,
                role="HOD",
                college=r["college"],
                department=r["department"],
                designation=r.get("designation") or "Professor & Head",
            )
            db.add(u)
            db.flush()
            hods_by_clg_dept[(r["college"], r["department"])] = u
            all_hods.append(u)

        subject_objs = []
        for (clg, dept), h in hods_by_clg_dept.items():
            d = cur.get(dept) or {}
            for sem, items in (d.get("semesters") or {}).items():
                for it in items:
                    if it.get("type") == "OPEN_ELECTIVE" and it.get("options"):
                        for opt in it["options"]:
                            opt_name = f"{opt['name']} ({it['code']} Open Elective)"
                            subject_objs.append(Subject(
                                hod_id=h.id, code=opt["code"], name=opt_name,
                                semester=str(sem), regulation="2021", degree=d.get("degree")
                            ))
                    else:
                        subject_objs.append(Subject(
                            hod_id=h.id, code=it["code"], name=it["name"],
                            semester=str(sem), regulation="2021", degree=d.get("degree")
                        ))
        db.bulk_save_objects(subject_objs)
        db.flush()

        staff_by_clg_dept = {}
        hod_staff_links = []
        for r in rows:
            if r["role"] != "STAFF":
                continue
            key = (r["college"], r["department"])
            h = hods_by_clg_dept.get(key)
            if not h:
                continue
            u = User(
                name=r["name"],
                email=r["email"].strip().lower(),
                password_hash=pw,
                role="STAFF",
                college=r["college"],
                department=r["department"],
                designation=r.get("designation") or "Assistant Professor",
            )
            db.add(u)
            db.flush()
            hod_staff_links.append(HodStaff(hod_id=h.id, staff_id=u.id))
            staff_by_clg_dept.setdefault(key, []).append(u)

        db.bulk_save_objects(hod_staff_links)
        db.commit()

        now = datetime.utcnow()
        DOCS = [
            ("Anna University R2021 QP Guidelines",
             "Anna University Regulation 2021 Question Paper Guidelines\n\n"
             "- Part A: 10 x 2 marks, CO and BTL against every question.\n"
             "- Part B: 5 x 16 marks, either/or choice.\n"
             "- Cover the prescribed syllabus units only.\n"
             "- Maintain K1-K2 for Part A, K3-K5 for Part B.\n"),
            ("Bloom's Taxonomy Action Verbs",
             "K1 Remember: define, list, state\nK2 Understand: explain, describe\nK3 Apply: solve, demonstrate\n"
             "K4 Analyse: compare, examine\nK5 Evaluate: justify, assess\nK6 Create: design, develop\n")
        ]

        ref_paths = []
        for title, text in DOCS:
            p = store_encrypted(text.encode(), ".txt", "reference")
            ref_paths.append((title, p, title.replace(" ", "_").replace("'", "") + ".txt"))

        def fill(c, subj, part_a=10, part_b=True):
            for n, q in enumerate(c["part_a"]["questions"], 1):
                if n <= part_a:
                    q.update(
                        text=f"Define and illustrate key concept {n} in {subj} with an engineering example.",
                        co=f"CO{(n - 1) % 5 + 1}",
                        btl="K1" if n <= 5 else "K2"
                    )
            if part_b:
                for k, q in enumerate(c["part_b"]["questions"], 1):
                    for o in ("a", "b"):
                        for p in q[o]:
                            p.update(
                                text=f"Analyze and derive Module {k} Topic ({o.upper()}) in {subj} with neat diagrams.",
                                co=f"CO{(k - 1) % 5 + 1}",
                                btl="K3" if k <= 3 else "K4"
                            )
            return c

        ref_objs = []
        for (clg, dept), h in hods_by_clg_dept.items():
            for title, p, fn in ref_paths:
                ref_objs.append(ReferenceDoc(hod_id=h.id, title=title, file_path=p, file_name=fn))
            subs = db.query(Subject).filter_by(hod_id=h.id).order_by(Subject.semester, Subject.code).all()
            team = staff_by_clg_dept.get((clg, dept)) or []
            if not subs or not team:
                continue

            ext_candidates = [
                st for (oclg, odept), slist in staff_by_clg_dept.items()
                if oclg != clg and odept == dept for st in slist
            ]

            plan = [
                (team[0], "APPROVED", -12, "CAT I"),
                (team[1 % len(team)], "SUBMITTED", 4, "CAT II"),
                (team[2 % len(team)], "RETURNED", 5, "CAT II"),
                (team[0], "ASSIGNED", 9, "Model Exam"),
            ]
            if ext_candidates:
                plan.append((ext_candidates[0], "SUBMITTED", 6, "Model Exam"))

            for i, (st, status, days, exam) in enumerate(plan):
                s = subs[i % len(subs)]
                a = Assignment(
                    hod_id=h.id, staff_id=st.id, subject_code=s.code, subject_name=s.name,
                    paper_name=f"{exam} - {s.name}", exam=exam, semester=s.semester, regulation="2021",
                    degree=s.degree, department=dept, college=clg, status=status,
                    deadline=now + timedelta(days=days),
                    instructions="Cover units 1 and 2 only." if exam == "CAT I" else "Cover units 3 and 4."
                )
                if status != "ASSIGNED":
                    c = qp_paper.initial_content(qp_paper.get_template(db, h.id), a)
                    fill(c, s.name)
                    a.content, a.mode, a.rounds, a.submitted_at = json.dumps(c), "TYPED", 1, now - timedelta(days=1, hours=i)
                db.add(a)
                db.flush()

                if status in ("APPROVED", "SUBMITTED", "RETURNED"):
                    v = PaperVersion(assignment_id=a.id, round=1, mode="TYPED", content=a.content, submitted_at=a.submitted_at)
                    if status == "APPROVED":
                        a.reviewed_at = v.decided_at = now - timedelta(hours=10)
                        v.decision, v.decision_note = "APPROVED", "Good syllabus coverage. Approved."
                    elif status == "RETURNED":
                        marks = {"a:1": "Make this 2-mark question more specific.", "b:0:a:0": "Update CO tag to CO2."}
                        a.return_note = "Two lines need revision - see the red marks."
                        a.review_marks = json.dumps(marks)
                        a.reviewed_at = v.decided_at = now - timedelta(hours=6)
                        v.decision, v.decision_note, v.marks = "RETURNED", a.return_note, a.review_marks
                    db.add(v)

                if i == 0:
                    db.add(ChangeRequest(
                        assignment_id=a.id, staff_id=st.id, hod_id=h.id, kind="MODIFY", status="PENDING",
                        reason="Syllabus revision in Unit 2; requesting permission to update Q12(b).",
                        requested_deadline=now + timedelta(days=3)
                    ))

        db.bulk_save_objects(ref_objs)
        db.commit()
        print(f"Seeded {len(all_hods)} HODs across 14 colleges x 11 departments successfully!")
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    b = backup_database("startup")
    if b:
        print(f"Database backup saved: {b}")
    init_db()
    seed()
    yield


app = FastAPI(title="Anna University QP Portal - All Campuses & Affiliated Colleges", version="3.2.0", lifespan=lifespan,
              docs_url=None if IS_PRODUCTION else "/docs", redoc_url=None if IS_PRODUCTION else "/redoc")
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])
for r in (auth.router, hod.router, staff.router, common.router):
    app.include_router(r)


@app.get("/api/health")
def health():
    return {"status": "ok"}
