import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../services/api';
import PaperSheet from '../../components/PaperSheet';
import { Badge, btn, btnGhost, btnPrimary, Card, downloadBlob, errMsg, fmt, inputCls, Msg, PageTitle, toLocalInput } from '../../components/ui';

export default function PaperDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const [a, setA] = useState(null); const [vs, setVs] = useState([]); const [view, setView] = useState(null);
  const [note, setNote] = useState(''); const [marks, setMarks] = useState({});
  const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const [dl, setDl] = useState(''); const [re, setRe] = useState('');
  const load = () => Promise.all([api.get(`/hod/assignments/${id}`), api.get(`/hod/assignments/${id}/versions`)]).then(([r, v]) => {
    setA(r.data); setVs(v.data); setMarks(r.data.status === 'SUBMITTED' ? r.data.marks || {} : {}); setView(null); setDl(toLocalInput(new Date(r.data.deadline + 'Z'))); });
  useEffect(() => { load(); setNote(''); }, [id]);
  const act = async (fn, msg) => { setErr(''); setOk(''); try { await fn(); setOk(msg); await load(); window.scrollTo(0, 0); } catch (x) { setErr(errMsg(x)); } };
  const mark = (k, v) => { const n = { ...marks }; if (v === null) delete n[k]; else n[k] = v; setMarks(n); api.put(`/hod/assignments/${id}/marks`, { marks: n }).catch(() => {}); };
  if (!a) return null;
  const count = Object.keys(marks).length;
  const open = ['ASSIGNED', 'IN_PROGRESS', 'RETURNED', 'SUBMITTED'].includes(a.status);
  const shownContent = view ? view.content : a.content;
  const reviewing = a.status === 'SUBMITTED' && !view;
  return (<>
    <PageTitle title={a.paper_name} sub={`${a.subject_code} – ${a.subject_name} · ${a.exam}`} right={<Badge status={a.status} overdue={a.overdue} />} />
    <Msg error={err} ok={ok} />
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2">
        {a.status === 'ASSIGNED' && <Card className="p-8 text-center text-gray-500 text-sm">Waiting for {a.staff.name} to start. Nothing to review yet.</Card>}
        {reviewing && (
          <Card className="p-5 mb-5 space-y-3 border-2 border-violet-300">
            <h2 className="text-sm font-black uppercase text-gray-600">Your decision</h2>
            <textarea className={inputCls} rows={3} placeholder="Note for the staff member (needed for “Request changes” without marked lines, and for “Reject”)" value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              <button className={`${btn} bg-emerald-600 hover:bg-emerald-700 text-white`} onClick={() => act(() => api.post(`/hod/assignments/${id}/approve`, { note }), 'Paper approved.')}>✓ Approve</button>
              <button className={`${btn} bg-amber-500 hover:bg-amber-600 text-white`} onClick={() => act(() => api.post(`/hod/assignments/${id}/return`, { note, marks }), 'Sent back for changes.')}>↩ Request changes{count ? ` (${count} marked)` : ''}</button>
              <button className={`${btn} bg-rose-600 hover:bg-rose-700 text-white`} onClick={() => window.confirm('Reject this paper? The staff member cannot revise it.') && act(() => api.post(`/hod/assignments/${id}/reject`, { note }), 'Paper rejected.')}>✕ Reject</button>
            </div>
          </Card>)}
        {view && <p className="mb-3 p-3 rounded-lg bg-slate-100 border text-sm font-semibold">Showing round {view.round} ({fmt(view.submitted_at)}) <button className="ml-3 text-blue-700 underline" onClick={() => setView(null)}>Back to latest</button></p>}
        {(view ? view.mode : a.mode) === 'FILE' && a.status !== 'ASSIGNED' && (
          <Card className="p-6 flex items-center justify-between"><div><p className="text-sm font-bold">{a.file_name}</p><p className="text-xs text-gray-500">Uploaded paper (only you can open it)</p></div>
            <button className={btnPrimary} onClick={() => downloadBlob(api, `/hod/assignments/${id}/file`, a.file_name || 'paper').catch((x) => setErr(errMsg(x)))}>Open file</button></Card>)}
        {(view ? view.mode : a.mode) === 'TYPED' && shownContent && a.status !== 'ASSIGNED' && (<>
          {reviewing && <p className="mb-3 text-xs font-semibold text-gray-500">Click any line to underline it in red and say what is wrong. {count > 0 && <b className="text-red-600">{count} line(s) marked.</b>}</p>}
          <PaperSheet content={shownContent} marks={view ? view.marks : marks} onMark={reviewing ? mark : undefined} /></>)}
        {a.return_note && ['RETURNED', 'REJECTED'].includes(a.status) && <p className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800"><b>{a.status === 'REJECTED' ? 'Rejected' : 'Returned'}:</b> {a.return_note}</p>}
      </div>
      <div className="space-y-4">
        <Card className="p-5 text-sm space-y-1">
          <h2 className="text-sm font-black uppercase text-gray-600 mb-2">Staff</h2>
          <p className="font-bold">{a.staff.name}</p><p className="text-gray-500">{a.staff.email}</p><p className="text-gray-500">{a.staff.college}</p>
          {a.staff.pending_invite && <p className="text-xs text-amber-700 font-semibold pt-1">Has not activated the account yet.</p>}
          <p className="text-xs text-gray-400 pt-2">Deadline {fmt(a.deadline)}</p>
          {a.instructions && <p className="text-xs pt-2"><b>Instructions:</b> {a.instructions}</p>}
        </Card>
        <Card className="p-5"><h2 className="text-sm font-black uppercase text-gray-600 mb-3">Versions</h2>
          {vs.length === 0 && <p className="text-xs text-gray-400">Nothing sent yet.</p>}
          {vs.map((v) => (<div key={v.id} className="mb-3 pl-3 border-l-4 border-slate-200 text-xs">
            <p className="font-bold">Round {v.round} · {fmt(v.submitted_at)}</p>
            <p>{v.decision ? <Badge status={v.decision} /> : <span className="text-violet-700 font-bold">Waiting for review</span>}</p>
            {v.decision_note && <p className="text-gray-600 mt-1">{v.decision_note}</p>}
            {v.mode === 'TYPED' && <button className="text-blue-700 font-bold mt-1" onClick={() => { setView(v); window.scrollTo(0, 0); }}>View this version</button>}</div>))}</Card>
        {open && (
          <Card className="p-5 space-y-3 text-sm">
            <h2 className="text-sm font-black uppercase text-gray-600">Manage</h2>
            <div className="flex gap-2"><input type="datetime-local" className={inputCls} value={dl} onChange={(e) => setDl(e.target.value)} />
              <button className={btnGhost} onClick={() => act(() => api.put(`/hod/assignments/${id}/deadline`, { deadline: new Date(dl).toISOString() }), 'Deadline changed.')}>Set</button></div>
            <button className={`${btnGhost} w-full`} onClick={() => act(() => api.post(`/hod/assignments/${id}/resend`), 'Assignment e-mail sent again.')}>Resend e-mail</button>
            {a.invite_link && <input readOnly className={`${inputCls} text-xs`} value={a.invite_link} onFocus={(e) => e.target.select()} />}
            {a.status !== 'SUBMITTED' && (<div className="flex gap-2"><input className={inputCls} type="email" placeholder="Give to another e-mail" value={re} onChange={(e) => setRe(e.target.value)} />
              <button className={btnGhost} onClick={() => act(() => api.post(`/hod/assignments/${id}/reassign`, { staff_email: re }), 'Reassigned.')}>Go</button></div>)}
            <button className="w-full text-xs font-bold text-red-600 hover:underline" onClick={() => window.confirm('Cancel this assignment?') && act(() => api.post(`/hod/assignments/${id}/cancel`), 'Cancelled.')}>Cancel assignment</button>
          </Card>)}
        {a.status === 'REJECTED' && (<Card className="p-5 space-y-2"><h2 className="text-sm font-black uppercase text-gray-600">Give it to someone else</h2>
          <input className={inputCls} type="email" placeholder="Staff e-mail" value={re} onChange={(e) => setRe(e.target.value)} />
          <button className={`${btnPrimary} w-full`} onClick={() => act(() => api.post(`/hod/assignments/${id}/reassign`, { staff_email: re }), 'Reassigned.')}>Reassign</button></Card>)}
        <button className="text-xs font-bold text-blue-700 hover:underline" onClick={() => nav('/hod/papers')}>← All papers</button>
      </div>
    </div>
  </>);
}
