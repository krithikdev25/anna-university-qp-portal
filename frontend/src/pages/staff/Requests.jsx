import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { Card, Empty, fmt, PageTitle } from '../../components/ui';

const TONE = { PENDING: 'bg-amber-100 text-amber-800', APPROVED: 'bg-emerald-100 text-emerald-800', REJECTED: 'bg-red-100 text-red-800' };
export default function MyRequests() {
  const [rows, setRows] = useState(null);
  const load = () => api.get('/staff/requests').then((r) => setRows(r.data));
  useEffect(() => { load(); }, []);
  if (!rows) return null;
  return (<>
    <PageTitle title="My requests" sub="Changes and extra time you applied for. Open a paper to apply." />
    <Card className="divide-y divide-gray-100">{rows.length === 0 && <Empty>You have not applied for anything.</Empty>}
      {rows.map((r) => (<div key={r.id} className="p-4 flex flex-wrap justify-between gap-2 text-sm"><div>
        <Link to={`/staff/papers/${r.assignment_id}`} className="font-bold hover:underline">{r.paper_name}</Link> · {r.kind === 'MODIFY' ? 'Reopen the paper' : 'More time'}
        <p className="text-xs text-gray-500 mt-1">{r.reason}</p>{r.requested_deadline && <p className="text-xs text-gray-400">Asked: {fmt(r.requested_deadline)}</p>}
        {r.hod_note && <p className="text-xs text-gray-700 mt-1">HOD: {r.hod_note}</p>}</div>
        <div className="text-right space-y-1"><span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${TONE[r.status]}`}>{r.status}</span>
          {r.status === 'PENDING' && <button className="block ml-auto text-xs font-bold text-red-600" onClick={() => api.delete(`/staff/requests/${r.id}`).then(load)}>Withdraw</button>}</div></div>))}</Card>
  </>);
}
