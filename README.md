# QP Portal – Invite Edition
HOD logs in, uploads the paper template, lists subjects/staff, and assigns a paper (paper name, exam, deadline) to a
staff e-mail — same college or another. The staff member gets an e-mail with a link (new people set a password), types
the paper into the template or uploads a file, and sends it. Only the HOD sees the paper and approves / returns it.
No year coordinators, no timetable/exam/student modules.

## Features
- Login page with campus image and one-click demo buttons (HOD, staff of the same college, staff of another college)
- HOD: dashboard (counts, deadlines, by-exam progress), subjects, staff list (any college), Word template upload/edit,
  assign paper (paper name, exam, deadline, staff e-mail, instructions), reassign, extend deadline, cancel, resend invite
- Review: click any line to underline it in red with a note; Approve / Request changes / Reject; version history per round
- Change requests: staff apply to reopen a sent/approved paper or ask for more time; HOD approves or declines
- Reference documents (syllabus, pattern) shared with the staff you assigned; Reports + tracking CSV export
- Staff: dashboard, my assignments, type in the template or upload a file, red marks shown when returned, requests, docs
- Notifications, history, invitation e-mails (SMTP or saved in backend/outbox)


## Run (ports 8012 / 5182, so they don't clash with other projects)
Terminal 1:
    cd backend
    python3 -m venv venv && source venv/bin/activate
    pip install -r requirements.txt
    python -m uvicorn app.main:app --host 0.0.0.0 --port 8012 --reload --env-file .env
Terminal 2:
    cd frontend
    npm install
    npm run dev          # http://localhost:5182   (Safari: http://127.0.0.1:5182)

**If you ran an older copy before, delete backend/database.db first** (demo data is only created on an empty database).
First start creates database.db with demo data: 11 HODs, 352 college staff, R2021 subject lists, sample papers.
Logins: see logins.csv (password Demo@Pass1234). Example HOD: hod.aids@srmvec.ac.in
Invite demo: http://localhost:5182/accept/demo-invite-token-meenakshi-0001  (teacher from another college)

## E-mail
Without SMTP, every e-mail is saved as an .eml in backend/outbox/ and the invite link is shown to the HOD to share.
To really send, create backend/.env:
    QP_SMTP_HOST=smtp.gmail.com
    QP_SMTP_PORT=587
    QP_SMTP_USER=you@gmail.com
    QP_SMTP_PASSWORD=app-password
    QP_PUBLIC_URL=http://<address people open the portal at>
Invite links use QP_PUBLIC_URL, so set it to the address external staff can reach.
# anna-university-qp-portal
