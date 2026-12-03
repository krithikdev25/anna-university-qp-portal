import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { Badge, btnGhost, btnPrimary, Card, fmt, PageTitle } from '../../components/ui';

export default function MyPapers() {
  const [rows, setRows] = useState(null);
  useEffect(() => { api.get('/staff/assignments').then((r) => setRows(r.data)); }, []);
  if (!rows) return null;
  return (<>
    <PageTitle title="My assignments" sub="Question papers HODs have asked you to prepare" />
    {rows.length === 0 && <Card className="p-8 text-center text-gray-400 text-sm">No assignments yet.</Card>}
    <div className="grid gap-3">
      {rows.map((a) => (
        <Card key={a.id} className="p-5 flex flex-wrap items-center justify-between gap-3">
          <div><p className="font-black">{a.paper_name}</p>
            <p className="text-xs text-gray-500">{a.subject_code} – {a.subject_name} · {a.exam}</p>
            <p className="text-xs text-gray-400 mt-1">From {a.hod.name}, {a.hod.department}{a.hod.college ? `, ${a.hod.college}` : ''}</p>
            {a.return_note && a.status === 'RETURNED' && <p className="mt-2 text-xs font-semibold text-rose-700">HOD: {a.return_note}</p>}</div>
          <div className="text-right space-y-2"><Badge status={a.status} overdue={a.overdue} /><p className="text-xs text-gray-500">Due {fmt(a.deadline)}</p>
            <Link to={`/staff/papers/${a.id}`} className={['SUBMITTED', 'APPROVED', 'REJECTED'].includes(a.status) ? btnGhost : btnPrimary}>{['SUBMITTED', 'APPROVED', 'REJECTED'].includes(a.status) ? 'View' : a.status === 'ASSIGNED' ? 'Start' : 'Continue'}</Link></div>
        </Card>))}
    </div>
  </>);
}
