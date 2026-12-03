import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { Badge, Banner, Card, Empty, fmt, Stat } from '../../components/ui';

export default function StaffDashboard() {
  const { user } = useAuth(); const [d, setD] = useState(null);
  useEffect(() => { api.get('/staff/dashboard').then((r) => setD(r.data)); }, []);
  if (!d) return null; const c = d.counts;
  return (<>
    <Banner title={`Welcome, ${user.name}`} sub={`${user.designation || 'Faculty'} · ${user.department || ''} · ${user.college || ''} · ${d.total} assignment(s)`} />
    <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
      <Stat n={(c.ASSIGNED || 0) + (c.IN_PROGRESS || 0)} label="To do" tone="text-sky-700" /><Stat n={c.RETURNED || 0} label="Returned" tone="text-rose-600" />
      <Stat n={c.SUBMITTED || 0} label="With HOD" tone="text-violet-700" /><Stat n={c.APPROVED || 0} label="Approved" tone="text-emerald-700" /><Stat n={d.overdue} label="Overdue" tone="text-red-600" />
    </div>
    {d.returned.length > 0 && <Card className="p-5 mb-6 border-rose-200 bg-rose-50/40"><h2 className="text-sm font-black uppercase text-rose-700 mb-2">HOD asked for changes</h2>
      {d.returned.map((a) => (<Link key={a.id} to={`/staff/papers/${a.id}`} className="block py-2 text-sm hover:underline"><b>{a.paper_name}</b> — {a.return_note}</Link>))}</Card>}
    <Card className="p-5"><h2 className="text-sm font-black uppercase text-gray-600 mb-3">Next deadlines</h2>
      {d.todo.length === 0 && <Empty>Nothing to do right now.</Empty>}
      {d.todo.map((a) => (<Link key={a.id} to={`/staff/papers/${a.id}`} className="flex items-center justify-between py-3 border-b last:border-0 border-gray-100 hover:bg-gray-50 px-2 rounded">
        <span><b className="text-sm">{a.paper_name}</b><br /><span className="text-xs text-gray-500">{a.hod.name} · {a.hod.college}</span></span>
        <span className="text-right"><Badge status={a.status} overdue={a.overdue} /><br /><span className="text-[11px] text-gray-400">Due {fmt(a.deadline)}</span></span></Link>))}</Card>
    {d.pending_requests > 0 && <p className="mt-4 text-sm font-semibold text-amber-700">{d.pending_requests} request(s) waiting for the HOD. <Link to="/staff/requests" className="underline">View</Link></p>}
  </>);
}
