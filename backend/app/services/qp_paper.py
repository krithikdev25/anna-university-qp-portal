"""HOD question-paper template (parsed from a Word file or edited in the portal) and the paper
content staff type into it. Pure functions - no database access except the template store."""
import copy
import json
import re
from typing import Optional

from sqlalchemy.orm import Session

from app.models import AppSetting

ROMAN = {1: "I", 2: "II", 3: "III", 4: "IV", 5: "V", 6: "VI", 7: "VII", 8: "VIII"}
ROMAN_R = {v: k for k, v in ROMAN.items()}

DEFAULT_TEMPLATE = {
    "header": {
        "qp_code": "",
        "college": "ANNA UNIVERSITY, CHENNAI",
        "autonomous": "(Affiliated Institution / University Campus)",
        "department": "DEPARTMENT OF {department}",
        "exam_title": "CONTINUOUS ASSESSMENT TEST – I",
        "semester_line": "({term})",
        "subject_line": "{code} – {name}",
        "regulation": "(Regulation {regulation})",
        "branch_year_sem": "Branch : {degree}    Year : {year}    Semester : {semester}",
        "date": "",
        "duration": "3 Hours",
        "max_marks": "Maximum: 100 Marks",
        "instruction": "Answer ALL questions",
    },
    "part_a": {"title": "PART A - (10 x 2 = 20 Marks)", "count": 10},
    "part_b": {"title": "PART B - (5 x 16 = 80 Marks)", "count": 5},
}


def _key(hod_id: int) -> str:
    return f"qp_template:{hod_id}"


def get_template(db: Session, hod_id: int) -> dict:
    row = db.query(AppSetting).filter(AppSetting.key == _key(hod_id)).first()
    t = copy.deepcopy(DEFAULT_TEMPLATE)
    if row and row.value:
        try:
            saved = json.loads(row.value)
            for part in t:
                if isinstance(saved.get(part), dict):
                    t[part].update({k: v for k, v in saved[part].items() if k in t[part]})
        except ValueError:
            pass
    return t


def save_template(db: Session, hod_id: int, data: dict) -> dict:
    t = copy.deepcopy(DEFAULT_TEMPLATE)
    for part in t:
        src = data.get(part) or {}
        for k in t[part]:
            if k in src:
                v = src[k]
                t[part][k] = max(1, min(int(v), 20)) if k == "count" else str(v)[:300]
    row = db.query(AppSetting).filter(AppSetting.key == _key(hod_id)).first()
    if not row:
        row = AppSetting(key=_key(hod_id))
        db.add(row)
    row.value = json.dumps(t)
    db.commit()
    return t


def _sem_year(sem: str):
    s = (sem or "").strip().upper().replace("SEMESTER", "").replace("SEM", "").strip()
    n = int(s) if s.isdigit() else ROMAN_R.get(s)
    if not n:
        return sem or "", ""
    return ROMAN.get(n, str(n)), ROMAN.get((n + 1) // 2, "")


def initial_content(t: dict, a) -> dict:
    """Blank paper from the template; the per-paper details come from the assignment `a`."""
    sem, year = _sem_year(a.semester)
    fill = {"department": (a.department or "").upper(), "code": a.subject_code, "name": (a.subject_name or "").upper(),
            "regulation": (a.regulation or "").lstrip("Rr"), "term": (a.exam or "").upper(),
            "degree": a.degree or "", "year": year, "semester": sem}
    header = {}
    for k, v in t["header"].items():
        try:
            header[k] = v.format(**fill)
        except (KeyError, IndexError, ValueError):
            header[k] = v
    if a.college and header.get("college") == DEFAULT_TEMPLATE["header"]["college"]:
        header["college"] = a.college.upper()
    ex = (a.exam or "").strip().upper()
    if "ASSESSMENT TEST" in header["exam_title"].upper() or "EXAMINATION" in header["exam_title"].upper():
        if ex in ("CAT I", "CAT II"):
            header["exam_title"] = "CONTINUOUS ASSESSMENT TEST – " + ex.split()[-1]
        elif ex:
            header["exam_title"] = ex
    header["semester_line"] = f"({ex})" if ex else header["semester_line"]
    blank = {"text": "", "co": "", "btl": ""}
    return {
        "header": header,
        "part_a": {"title": t["part_a"]["title"], "questions": [dict(blank) for _ in range(t["part_a"]["count"])]},
        "part_b": {"title": t["part_b"]["title"],
                   "questions": [{"a": [dict(blank, marks=_each(t["part_b"]["title"]))], "b": [dict(blank, marks=_each(t["part_b"]["title"]))]}
                                 for _ in range(t["part_b"]["count"])]},
    }


def _each(title: str, default: str = "16") -> str:
    import re
    m = re.search(r"\(\s*\d+\s*[xX×*]\s*(\d+)", title or "")
    return m.group(1) if m else default


def clean_content(c: dict) -> dict:
    """Keep only known keys / strings so stored JSON stays well-formed."""
    s = lambda v, n=4000: str(v or "")[:n]
    q = lambda d: {"text": s(d.get("text")), "co": s(d.get("co"), 10), "btl": s(d.get("btl"), 10)}
    out = {"header": {k: s(v, 300) for k, v in (c.get("header") or {}).items() if k in DEFAULT_TEMPLATE["header"]},
           "part_a": {"title": s((c.get("part_a") or {}).get("title"), 200),
                      "questions": [q(x) for x in ((c.get("part_a") or {}).get("questions") or [])[:30]]},
           "part_b": {"title": s((c.get("part_b") or {}).get("title"), 200), "questions": []}}
    for item in ((c.get("part_b") or {}).get("questions") or [])[:15]:
        out["part_b"]["questions"].append(
            {o: [dict(q(x), marks=s(x.get("marks"), 5)) for x in (item.get(o) or [])[:4]] for o in ("a", "b")})
    return out


def is_filled(c: dict) -> bool:
    qa = (c.get("part_a") or {}).get("questions") or []
    qb = (c.get("part_b") or {}).get("questions") or []
    return bool(qa) and all(x.get("text", "").strip() for x in qa) and bool(qb) and all(
        all(p.get("text", "").strip() for p in item.get(o, [])) and item.get(o) for item in qb for o in ("a", "b"))


import re as _re

_RULES = [  # (field, test on the upper-cased line) - first match wins, each field once
    ("college", lambda u: "COLLEGE" in u),
    ("autonomous", lambda u: "AUTONOMOUS" in u),
    ("department", lambda u: u.startswith("DEPARTMENT")),
    ("exam_title", lambda u: any(w in u for w in ("ASSESSMENT TEST", "INTERNAL TEST", "MODEL EXAM", "EXAMINATION", "CAT"))),
    ("semester_line", lambda u: "SEMESTER" in u and u.startswith("(")),
    ("regulation", lambda u: "REGULATION" in u),
    ("branch_year_sem", lambda u: "BRANCH" in u or ("YEAR" in u and "SEMESTER" in u)),
    ("instruction", lambda u: u.startswith("ANSWER")),
]


def _lines_of_docx(data: bytes):
    """Text lines of a .docx in document order (paragraphs, and each table row joined with ' | ').
    Standard library only (zip + XML), so no extra package is needed on the server."""
    import io
    import zipfile
    import xml.etree.ElementTree as ET
    W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
    root = ET.fromstring(zipfile.ZipFile(io.BytesIO(data)).read("word/document.xml"))
    text = lambda el: "".join(t.text or "" for t in el.iter(W + "t"))
    lines = []
    body = root.find(W + "body")
    for el in list(body):
        if el.tag == W + "p":
            lines.append(text(el))
        elif el.tag == W + "tbl":
            for tr in el.iter(W + "tr"):
                cells = []
                for tc in tr.findall(W + "tc"):
                    c = text(tc)
                    if c not in cells:
                        cells.append(c)
                lines.append("  |  ".join(cells))
    return [" ".join(x.split()) for x in lines if x and x.strip()]


def template_from_docx(data: bytes) -> tuple:
    """Returns (template, found_fields). Unknown/missing lines keep the SRM defaults."""
    t = copy.deepcopy(DEFAULT_TEMPLATE)
    found = []
    lines = _lines_of_docx(data)
    pa = pb = 0
    in_a = in_b = False
    for ln in lines:
        u = ln.upper()
        m = re.search(r"PART\s*[-–]?\s*([AB])\b", u)
        if m and ("MARK" in u or "X" in u):
            part = "part_a" if m.group(1) == "A" else "part_b"
            t[part]["title"] = ln.split("|")[0].strip()
            n = re.search(r"\(\s*(\d+)\s*[xX×*]\s*\d+", ln)
            if n:
                t[part]["count"] = max(1, min(int(n.group(1)), 20))
            found.append(part)
            in_a, in_b = part == "part_a", part == "part_b"
            continue
        for key, label in (("date", "DATE"), ("duration", "DURATION"), ("max_marks", "MAXIMUM")):
            mm = re.search(label + r"\s*[:.]?\s*(.*?)(?=\s*(?:DATE|DURATION|MAXIMUM|TIME|\|)|$)", u)
            if mm and key not in found:
                val = ln[mm.start(1):mm.start(1) + len(mm.group(1))].strip(" :|")
                if key == "max_marks":
                    val = ln[mm.start():mm.start() + len(mm.group(0))].strip(" |")
                if val or key == "date":
                    t["header"][key] = "" if key == "date" else val
                    found.append(key)
        if "QUESTION PAPER CODE" in u and "qp_code" not in found:
            found.append("qp_code")
            continue
        for key, test in _RULES:
            if key not in found and test(u) and len(ln) < 160:
                t["header"][key] = ln.split("|")[0].strip()
                found.append(key)
                break
        if re.match(r"^\s*\d{1,2}\s*[.)]", ln):
            pa += in_a
            pb += in_b
    # placeholders for the per-paper details, so each staff's paper is filled with its own subject
    for key in ("department", "subject_line", "regulation", "branch_year_sem", "semester_line"):
        t["header"][key] = DEFAULT_TEMPLATE["header"][key]
    return t, sorted(set(found))
