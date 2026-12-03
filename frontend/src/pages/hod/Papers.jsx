import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { Badge, btnGhost, btnPrimary, Card, fmt, inputCls, PageTitle, STATUS } from '../../components/ui';

export default function Papers() {
  const [rows, setRows] = useState([]);
  const [f, setF] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => { api.get('/hod/assignments').then((r) => setRows(r.data)); }, []);
  const shown = rows.filter((r) => (!f || r.status === f) && (!q || `${r.paper_name} ${r.subject_code} ${r.staff.name} ${r.staff.email}`.toLowerCase().includes(q.toLowerCase())));
  return (<>
    <PageTitle title="Question papers" sub={`${rows.length} assignments`} right={<Link to="/hod/new" className={btnPrimary}>Assign a paper</Link>} />
    <div className="flex flex-wrap gap-2 mb-4">
      <input className={`${inputCls} max-w-xs`} placeholder="Search paper, subject or staff" value={q} onChange={(e) => setQ(e.target.value)} />
      <select className={`${inputCls} max-w-[180px]`} value={f} onChange={(e) => setF(e.target.value)}>
        <option value="">All statuses</option>{Object.entries(STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
      </select>
    </div>
    <Card className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-[11px] uppercase text-gray-500"><tr>{['Paper', 'Staff', 'Exam', 'Deadline', 'Status', ''].map((h) => <th key={h} className="text-left p-3">{h}</th>)}</tr></thead>
        <tbody>
          {shown.map((a) => (
            <tr key={a.id} className="border-t border-gray-100 hover:bg-gray-50">
              <td className="p-3"><b>{a.paper_name}</b><br /><span className="text-xs text-gray-500">{a.subject_code}</span></td>
              <td className="p-3">{a.staff.name}<br /><span className="text-xs text-gray-500">{a.staff.email} · {a.staff.college}</span></td>
              <td className="p-3">{a.exam}</td><td className="p-3 whitespace-nowrap">{fmt(a.deadline)}</td>
              <td className="p-3"><Badge status={a.status} overdue={a.overdue} /></td>
              <td className="p-3 text-right"><Link to={`/hod/papers/${a.id}`} className={btnGhost}>{a.status === 'SUBMITTED' ? 'Review' : 'Open'}</Link></td>
            </tr>))}
          {shown.length === 0 && <tr><td colSpan="6" className="p-6 text-center text-gray-400">No papers.</td></tr>}
        </tbody>
      </table>
    </Card>
  </>);
}
