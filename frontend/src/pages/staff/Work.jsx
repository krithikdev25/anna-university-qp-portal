import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../../services/api';
import PaperSheet from '../../components/PaperSheet';
import { Badge, btn, btnGhost, btnPrimary, Card, errMsg, fmt, inputCls, Msg, PageTitle, toLocalInput } from '../../components/ui';

export default function Work() {
  const { id } = useParams();
  const [a, setA] = useState(null); const [c, setC] = useState(null); const [mode, setMode] = useState('type');
  const [err, setErr] = useState(''); const [ok, setOk] = useState(''); const [dirty, setDirty] = useState(false);
  const [req, setReq] = useState(null);
  const ref = useRef();
  const load = () => api.get(`/staff/assignments/${id}`).then((r) => { setA(r.data); setC(r.data.content); setMode(r.data.mode === 'FILE' ? 'file' : 'type'); });
  useEffect(() => { load(); }, [id]);
  useEffect(() => { if (!dirty) return undefined; const h = (e) => { e.preventDefault(); e.returnValue = ''; }; window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h); }, [dirty]);
  const wrap = async (fn, msg) => { setErr(''); setOk(''); try { await fn(); if (msg) setOk(msg); window.scrollTo(0, 0); } catch (x) { setErr(errMsg(x)); } };
  const save = () => wrap(async () => { await api.put(`/staff/assignments/${id}/paper`, c); setDirty(false); await load(); }, 'Draft saved.');
  const upload = (e) => { const fl = e.target.files[0]; if (!fl) return; const fd = new FormData(); fd.append('file', fl); wrap(async () => { await api.post(`/staff/assignments/${id}/upload`, fd); await load(); }, 'File uploaded.'); e.target.value = ''; };
  const submit = () => wrap(async () => {
    if (mode === 'type') await api.put(`/staff/assignments/${id}/paper`, c);
    else if (a.mode !== 'FILE') throw { response: { data: { detail: 'Upload the file first.' } } };
    await api.post(`/staff/assignments/${id}/submit`); setDirty(false); await load();
  }, 'Sent to the HOD.');
  const sendReq = (e) => { e.preventDefault(); wrap(async () => {
    await api.post(`/staff/assignments/${id}/requests`, { kind: req.kind, reason: req.reason, requested_deadline: req.kind === 'EXTEND' ? new Date(req.deadline).toISOString() : null });
    setReq(null); await load(); }, 'Request sent to the HOD.'); };
  if (!a) return null;
  const marks = a.status === 'RETURNED' ? a.marks : {};
  const canAsk = !a.pending_request && (['SUBMITTED', 'APPROVED'].includes(a.status) || a.status === 'ASSIGNED' || a.status === 'IN_PROGRESS' || a.status === 'RETURNED');
  const askKinds = ['SUBMITTED', 'APPROVED'].includes(a.status) ? [['MODIFY', 'Apply for changes']] : [['EXTEND', 'Ask for more time']];
  return (<>
    <PageTitle title={a.paper_name} sub={`${a.subject_code} – ${a.subject_name} · ${a.exam} · from ${a.hod.name}${a.hod.college ? `, ${a.hod.college}` : ''}`} right={<Badge status={a.status} overdue={a.overdue} />} />
    <Msg error={err} ok={ok} />
    <p className="text-xs text-gray-500 mb-3">Deadline {fmt(a.deadline)}</p>
    {a.instructions && <p className="mb-3 p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-900"><b>HOD instructions:</b> {a.instructions}</p>}
    {a.return_note && ['RETURNED', 'REJECTED'].includes(a.status) && <p className="mb-3 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800"><b>{a.status === 'REJECTED' ? 'Rejected by HOD' : 'Returned by HOD'}:</b> {a.return_note}{Object.keys(marks).length > 0 && ` — ${Object.keys(marks).length} line(s) underlined in red below.`}</p>}
    {a.status === 'SUBMITTED' && <p className="mb-3 p-3 rounded-lg bg-violet-50 border border-violet-200 text-sm text-violet-800">Sent to the HOD on {fmt(a.submitted_at)}. You can’t change it unless it is returned — or apply for changes.</p>}
    {a.status === 'APPROVED' && <p className="mb-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">Approved by the HOD. Thank you.</p>}
    {a.pending_request && <p className="mb-3 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">Your request is waiting for the HOD’s decision.</p>}
    {canAsk && !req && a.status !== 'CANCELLED' && <div className="flex gap-2 mb-4">
      {askKinds.map(([k, l]) => <button key={k} className={btnGhost} onClick={() => setReq({ kind: k, reason: '', deadline: toLocalInput(new Date(Date.now() + 3 * 864e5)) })}>{l}</button>)}
      {askKinds[0][0] === 'MODIFY' ? null : null}</div>}
    {req && (<Card className="p-5 mb-4 max-w-xl"><form onSubmit={sendReq} className="space-y-3"><h2 className="text-sm font-black uppercase text-gray-600">{req.kind === 'MODIFY' ? 'Apply for changes' : 'Ask for more time'}</h2>
      <textarea className={inputCls} rows={3} required minLength={5} placeholder={req.kind === 'MODIFY' ? 'What do you need to change, and why?' : 'Why do you need more time?'} value={req.reason} onChange={(e) => setReq({ ...req, reason: e.target.value })} />
      {req.kind === 'EXTEND' && <label className="block text-xs font-bold text-gray-500">New deadline<input type="datetime-local" className={inputCls} value={req.deadline} onChange={(e) => setReq({ ...req, deadline: e.target.value })} required /></label>}
      <div className="flex gap-2"><button className={btnPrimary}>Send to HOD</button><button type="button" className={btnGhost} onClick={() => setReq(null)}>Cancel</button></div></form></Card>)}
    {a.editable ? (<>
      <div className="flex flex-wrap gap-2 mb-4">
        {[['type', 'Type in the template'], ['file', 'Upload a file']].map(([k, l]) => (
          <button key={k} onClick={() => setMode(k)} className={`px-4 py-2 rounded-lg text-sm font-bold ${mode === k ? 'bg-slate-900 text-white' : 'bg-white border border-gray-300 text-gray-600'}`}>{l}</button>))}
      </div>
      {mode === 'type' ? (<>
        <PaperSheet content={c} edit marks={marks} onChange={(v) => { setC(v); setDirty(true); }} />
        <div className="max-w-4xl mx-auto flex gap-2 mt-4"><button className={btnGhost} onClick={save}>Save draft</button><button className={btnPrimary} onClick={submit}>Send to HOD</button></div>
      </>) : (
        <Card className="p-6 max-w-xl space-y-3">
          <p className="text-sm text-gray-600">Upload the finished paper (.docx, .doc or .pdf, up to 20 MB). It is stored encrypted and only the HOD can open it.</p>
          <input ref={ref} type="file" accept=".docx,.doc,.pdf" className="hidden" onChange={upload} />
          <div className="flex items-center gap-3"><button className={btnGhost} onClick={() => ref.current.click()}>{a.file_name ? 'Replace file' : 'Choose file'}</button>{a.file_name && <b className="text-sm">{a.file_name}</b>}</div>
          <button className={btnPrimary} disabled={!a.file_name} onClick={submit}>Send to HOD</button>
        </Card>)}
    </>) : (a.mode === 'TYPED' && <PaperSheet content={c} marks={marks} />)}
    {!a.editable && a.mode === 'FILE' && <Card className="p-5 text-sm">Uploaded file: <b>{a.file_name}</b></Card>}
    {a.versions.length > 0 && <Card className="p-5 mt-6 max-w-4xl mx-auto"><h2 className="text-sm font-black uppercase text-gray-600 mb-3">History of this paper</h2>
      {a.versions.map((v) => (<div key={v.round} className="mb-2 pl-3 border-l-4 border-slate-200 text-xs"><b>Round {v.round}</b> · sent {fmt(v.submitted_at)} · {v.decision ? <Badge status={v.decision} /> : 'waiting for HOD'}{v.decision_note && <p className="text-gray-600">{v.decision_note}</p>}</div>))}</Card>}
  </>);
}
