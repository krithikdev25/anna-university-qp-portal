import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { btn, Card, Empty, errMsg, fmt, inputCls, Msg, PageTitle } from '../../components/ui';

const TONE = { PENDING: 'bg-amber-100 text-amber-800', APPROVED: 'bg-emerald-100 text-emerald-800', REJECTED: 'bg-red-100 text-red-800' };
export default function Requests() {
  const [rows, setRows] = useState([]); const [notes, setNotes] = useState({}); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const load = () => api.get('/hod/requests').then((r) => setRows(r.data));
  useEffect(() => { load(); }, []);
  const decide = async (id, what) => { setErr(''); setOk(''); try { await api.post(`/hod/requests/${id}/${what}`, { note: notes[id] || '' }); setOk(what === 'approve' ? 'Approved.' : 'Declined.'); load(); } catch (x) { setErr(errMsg(x)); } };
  const pend = rows.filter((r) => r.status === 'PENDING'); const done = rows.filter((r) => r.status !== 'PENDING');
  return (<>
    <PageTitle title="Change requests" sub="Staff apply to reopen a sent paper or to get more time" />
    <Msg error={err} ok={ok} />
    <h2 className="text-sm font-black uppercase text-gray-600 mb-2">Waiting for you ({pend.length})</h2>
    {pend.length === 0 && <Card className="mb-6"><Empty>No pending requests.</Empty></Card>}
    <div className="grid gap-3 mb-8">{pend.map((r) => (
      <Card key={r.id} className="p-5">
        <div className="flex flex-wrap justify-between gap-2"><div><span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${r.kind === 'MODIFY' ? 'bg-violet-100 text-violet-800' : 'bg-sky-100 text-sky-800'}`}>{r.kind === 'MODIFY' ? 'Reopen paper' : 'More time'}</span>
          <Link to={`/hod/papers/${r.assignment.id}`} className="ml-2 font-black hover:underline">{r.assignment.paper_name}</Link>
          <p className="text-xs text-gray-500 mt-1">{r.staff.name} · {r.staff.email} · {r.staff.college}</p></div><p className="text-xs text-gray-400">{fmt(r.created_at)}</p></div>
        <p className="mt-3 text-sm bg-gray-50 border rounded-lg p-3">{r.reason}</p>
        {r.requested_deadline && <p className="text-xs text-gray-500 mt-2">Asked for deadline: <b>{fmt(r.requested_deadline)}</b></p>}
        <div className="flex flex-wrap gap-2 mt-3"><input className={`${inputCls} flex-1 min-w-[200px]`} placeholder="Note to the staff member (optional)" value={notes[r.id] || ''} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
          <button className={`${btn} bg-emerald-600 text-white`} onClick={() => decide(r.id, 'approve')}>Approve</button><button className={`${btn} bg-rose-600 text-white`} onClick={() => decide(r.id, 'reject')}>Decline</button></div>
      </Card>))}</div>
    <h2 className="text-sm font-black uppercase text-gray-600 mb-2">Earlier</h2>
    <Card className="divide-y divide-gray-100">{done.length === 0 && <Empty>Nothing yet.</Empty>}
      {done.map((r) => (<div key={r.id} className="p-4 text-sm flex flex-wrap justify-between gap-2"><div><b>{r.assignment.paper_name}</b> · {r.staff.name}<p className="text-xs text-gray-500">{r.kind === 'MODIFY' ? 'Reopen' : 'More time'}: {r.reason}</p>{r.hod_note && <p className="text-xs text-gray-600">Your note: {r.hod_note}</p>}</div>
        <span className={`h-fit px-2 py-0.5 rounded-full text-[11px] font-bold ${TONE[r.status]}`}>{r.status}</span></div>))}</Card>
  </>);
}
