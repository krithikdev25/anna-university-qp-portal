import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { Badge, Banner, btnPrimary, Card, Empty, fmt, Stat } from '../../components/ui';

export default function Dashboard() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [rows, setRows] = useState([]);
  useEffect(() => { api.get('/hod/dashboard').then((r) => setD(r.data)); api.get('/hod/assignments').then((r) => setRows(r.data)); }, []);
  if (!d) return null;
  const waiting = rows.filter((r) => r.status === 'SUBMITTED');
  const c = d.counts;
  return (<>
    <Banner title={`Welcome, ${user.name}`} sub={`${user.designation || 'Professor & Head'} · ${user.department} · ${user.college} · ${d.total} papers (${d.outside_staff} external staff)`} />
    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
      <Stat n={c.ASSIGNED} label="Assigned" tone="text-sky-700" /><Stat n={c.IN_PROGRESS} label="In progress" tone="text-amber-600" />
      <Stat n={c.SUBMITTED} label="To review" tone="text-violet-700" /><Stat n={c.RETURNED} label="Returned" tone="text-rose-600" />
      <Stat n={c.APPROVED} label="Approved" tone="text-emerald-700" /><Stat n={c.REJECTED} label="Rejected" tone="text-red-700" /><Stat n={d.overdue} label="Overdue" tone="text-red-600" />
    </div>
    <div className="grid lg:grid-cols-3 gap-6">
      <Card className="p-5 lg:col-span-2">
        <div className="flex items-center justify-between mb-3"><h2 className="text-sm font-black uppercase text-gray-600">Waiting for your review</h2><Link to="/hod/new" className={btnPrimary}>Assign a paper</Link></div>
        {waiting.length === 0 && <Empty>No submitted papers right now.</Empty>}
        {waiting.map((a) => (
          <Link key={a.id} to={`/hod/papers/${a.id}`} className="flex items-center justify-between py-3 border-b last:border-0 border-gray-100 hover:bg-gray-50 px-2 rounded">
            <span><b className="text-sm">{a.paper_name}</b><br /><span className="text-xs text-gray-500">{a.staff.name} · {a.staff.college}</span></span>
            <span className="text-right"><Badge status="SUBMITTED" /><br /><span className="text-[11px] text-gray-400">{fmt(a.submitted_at)}</span></span>
          </Link>))}
        {d.pending_requests > 0 && <Link to="/hod/requests" className="mt-3 block p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm font-bold text-amber-800">{d.pending_requests} staff request(s) waiting for your decision →</Link>}
      </Card>
      <div className="space-y-6">
        <Card className="p-5"><h2 className="text-sm font-black uppercase text-gray-600 mb-3">Deadlines coming up</h2>
          {d.due_soon.length === 0 && <Empty>Nothing pending.</Empty>}
          {d.due_soon.map((a) => (<Link key={a.id} to={`/hod/papers/${a.id}`} className="flex justify-between py-1.5 text-sm hover:text-blue-700"><span className="truncate pr-2">{a.staff.name}</span><span className="text-xs text-gray-400 whitespace-nowrap">{fmt(a.deadline)}</span></Link>))}</Card>
        <Card className="p-5"><h2 className="text-sm font-black uppercase text-gray-600 mb-3">By exam</h2>
          {d.by_exam.map((e) => (<div key={e.exam} className="mb-2"><div className="flex justify-between text-xs font-bold"><span>{e.exam}</span><span>{e.approved}/{e.total} approved</span></div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden"><div className="h-full bg-emerald-500" style={{ width: `${e.total ? (e.approved / e.total) * 100 : 0}%` }} /></div></div>))}</Card>
      </div>
    </div>
  </>);
}
