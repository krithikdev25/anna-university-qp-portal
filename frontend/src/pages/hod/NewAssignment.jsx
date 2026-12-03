import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { btnPrimary, Card, errMsg, inputCls, Msg, PageTitle, toLocalInput } from '../../components/ui';

const EXAMS = ['CAT I', 'CAT II', 'Model Exam', 'Semester Exam'];
const L = ({ t, children }) => <label className="block"><span className="text-[11px] font-black uppercase text-gray-500">{t}</span>{children}</label>;

export default function NewAssignment() {
  const nav = useNavigate();
  const [subjects, setSubjects] = useState([]);
  const [staff, setStaff] = useState([]);
  const [sem, setSem] = useState('');
  const [f, setF] = useState({ subject_id: '', subject_code: '', subject_name: '', paper_name: '', exam: 'CAT I', staff_email: '', staff_name: '', staff_college: '', instructions: '',
    deadline: toLocalInput(new Date(Date.now() + 7 * 864e5)) });
  const [manual, setManual] = useState(false);
  const [err, setErr] = useState(''); const [res, setRes] = useState(null); const [busy, setBusy] = useState(false);
  useEffect(() => { api.get('/hod/subjects').then((r) => setSubjects(r.data)); api.get('/hod/staff').then((r) => setStaff(r.data)); }, []);
  const sems = useMemo(() => [...new Set(subjects.map((s) => s.semester))].sort((a, b) => a - b), [subjects]);
  const known = staff.find((s) => s.email.toLowerCase() === f.staff_email.trim().toLowerCase());
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const body = { ...f, subject_id: manual ? null : Number(f.subject_id) || null, deadline: new Date(f.deadline).toISOString() };
      if (!manual && !body.subject_id) throw { response: { data: { detail: 'Choose a subject.' } } };
      const { data } = await api.post('/hod/assignments', body);
      setRes(data);
    } catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  if (res) return (<>
    <PageTitle title="Paper assigned" />
    <Card className="p-6 space-y-3 max-w-2xl">
      <p className="text-sm"><b>{res.paper_name}</b> was assigned to <b>{res.staff.name}</b> ({res.staff.email}).</p>
      <p className={`text-sm font-semibold ${res.mail?.sent ? 'text-emerald-700' : 'text-amber-700'}`}>{res.mail?.detail}</p>
      {res.invite_link && <div className="p-3 bg-gray-50 border rounded-lg"><p className="text-xs font-bold text-gray-500 mb-1">Invitation link (new account)</p>
        <input readOnly className={inputCls} value={res.invite_link} onFocus={(e) => e.target.select()} /></div>}
      <div className="flex gap-2"><button className={btnPrimary} onClick={() => nav('/hod/papers')}>View all papers</button>
        <button className="px-4 py-2 rounded-lg text-sm font-bold border" onClick={() => { setRes(null); setF({ ...f, staff_email: '', staff_name: '' }); }}>Assign another</button></div>
    </Card>
  </>);
  return (<>
    <PageTitle title="Assign a question paper" sub="Give the paper details and the staff e-mail. They can be from your college or another." />
    <form onSubmit={submit} className="grid lg:grid-cols-2 gap-6">
      <Card className="p-6 space-y-4">
        <h2 className="text-sm font-black uppercase text-gray-600">Paper</h2>
        <Msg error={err} />
        {!manual ? (<>
          <div className="grid grid-cols-3 gap-2">
            <L t="Semester"><select className={inputCls} value={sem} onChange={(e) => { setSem(e.target.value); setF({ ...f, subject_id: '' }); }}><option value="">All</option>{sems.map((s) => <option key={s}>{s}</option>)}</select></L>
            <div className="col-span-2"><L t="Subject"><select className={inputCls} value={f.subject_id} onChange={set('subject_id')} required>
              <option value="">Select…</option>{subjects.filter((s) => !sem || s.semester === sem).map((s) => <option key={s.id} value={s.id}>{s.code} – {s.name}</option>)}</select></L></div>
          </div>
          {(() => {
            const sel = subjects.find((s) => String(s.id) === String(f.subject_id));
            const m = sel?.name?.match(/\((OE-\d+) Open Elective\)/);
            if (!m) return null;
            const pair = subjects.filter((s) => s.semester === sel.semester && s.name.includes(`(${m[1]} Open Elective)`));
            return (
              <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900 space-y-1.5">
                <p className="font-bold">{m[1]} Open Elective — Choose 1 of 2 papers:</p>
                <div className="flex flex-wrap gap-2">
                  {pair.map((opt) => (
                    <button
                      type="button"
                      key={opt.id}
                      onClick={() => setF({ ...f, subject_id: String(opt.id) })}
                      className={`px-2.5 py-1.5 rounded border font-semibold transition ${String(opt.id) === String(f.subject_id) ? 'bg-blue-700 text-white border-blue-700' : 'bg-white text-blue-800 border-blue-300 hover:bg-blue-100'}`}
                    >
                      {opt.code} – {opt.name.replace(/\s*\(OE-\d+ Open Elective\)/, '')}
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}
        </>) : (
          <div className="grid grid-cols-3 gap-2"><L t="Code"><input className={inputCls} value={f.subject_code} onChange={set('subject_code')} required /></L>
            <div className="col-span-2"><L t="Subject name"><input className={inputCls} value={f.subject_name} onChange={set('subject_name')} required /></L></div></div>)}
        <button type="button" className="text-xs font-bold text-blue-700 hover:underline" onClick={() => setManual(!manual)}>{manual ? '← Pick from my subject list' : 'Subject not in my list? Type it'}</button>
        <L t="Paper name"><input className={inputCls} value={f.paper_name} onChange={set('paper_name')} placeholder="Leave empty for “CAT I – Subject name”" /></L>
        <div className="grid grid-cols-2 gap-3">
          <L t="Exam"><select className={inputCls} value={f.exam} onChange={set('exam')}>{EXAMS.map((x) => <option key={x}>{x}</option>)}</select></L>
          <L t="Deadline"><input type="datetime-local" className={inputCls} value={f.deadline} onChange={set('deadline')} required /></L>
        </div>
        <L t="Instructions (optional)"><textarea rows={3} className={inputCls} value={f.instructions} onChange={set('instructions')} placeholder="Units to cover, pattern, anything the staff must know" /></L>
      </Card>
      <Card className="p-6 space-y-4 h-fit">
        <h2 className="text-sm font-black uppercase text-gray-600">Staff</h2>
        <L t="Quick select from directory (Internal & External)">
          <select className={inputCls} value={known ? known.email : ''} onChange={(e) => setF({ ...f, staff_email: e.target.value })}>
            <option value="">-- Choose staff or type email below --</option>
            {staff.map((s) => (
              <option key={s.id} value={s.email}>
                {s.name} ({s.email}) — {s.department || 'General'} · {s.college}
              </option>
            ))}
          </select>
        </L>
        <L t="Staff e-mail"><input className={inputCls} type="email" list="staff-list" value={f.staff_email} onChange={set('staff_email')} placeholder="name@college.edu" required />
          <datalist id="staff-list">{staff.map((s) => <option key={s.id} value={s.email}>{s.name} · {s.department} · {s.college}</option>)}</datalist></L>
        {known ? (
          <div className="text-sm p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 space-y-0.5">
            <p><b>{known.name}</b> {known.pending_invite ? '· invitation pending' : ''}</p>
            <p className="text-xs">{known.department || 'Department'} · <b>{known.college}</b></p>
          </div>
        ) : f.staff_email && (<>
            <p className="text-xs text-amber-700 font-semibold">New external person — they get an invitation e-mail with a link to set a password.</p>
            <L t="Name"><input className={inputCls} value={f.staff_name} onChange={set('staff_name')} /></L>
            <L t="College"><input className={inputCls} value={f.staff_college} onChange={set('staff_college')} placeholder="Leave empty for your own college" /></L></>)}
        <button className={`${btnPrimary} w-full`} disabled={busy}>{busy ? 'Assigning…' : 'Assign and notify'}</button>
      </Card>
    </form>
  </>);
}
