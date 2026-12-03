import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { btnGhost, Card, Empty, PageTitle } from '../../components/ui';

export default function Reports() {
  const [rows, setRows] = useState([]); const [all, setAll] = useState([]);
  useEffect(() => { api.get('/hod/reports').then((r) => setRows(r.data)); api.get('/hod/assignments').then((r) => setAll(r.data)); }, []);
  const csv = () => {
    const head = ['Paper', 'Subject', 'Exam', 'Staff', 'Email', 'College', 'Deadline', 'Status', 'Rounds'];
    const lines = [head, ...all.map((a) => [a.paper_name, a.subject_code, a.exam, a.staff.name, a.staff.email, a.staff.college, a.deadline, a.status, a.rounds])]
      .map((r) => r.map((c) => `"${String(c ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
    const u = URL.createObjectURL(new Blob([lines], { type: 'text/csv' })); const l = document.createElement('a'); l.href = u; l.download = 'qp_tracking.csv'; l.click();
  };
  return (<>
    <PageTitle title="Reports" sub="Who has how many papers, and how far along" right={<button className={btnGhost} onClick={csv}>Export tracking CSV</button>} />
    <Card className="overflow-x-auto"><table className="w-full text-sm">
      <thead className="bg-gray-50 text-[11px] uppercase text-gray-500"><tr>{['Staff', 'College', 'Papers', 'Approved', 'Pending', 'Overdue', 'Resends'].map((h) => <th key={h} className="text-left p-3">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r) => (<tr key={r.staff.id} className="border-t border-gray-100"><td className="p-3"><b>{r.staff.name}</b><br /><span className="text-xs text-gray-500">{r.staff.email}</span></td><td className="p-3">{r.staff.college}</td>
        <td className="p-3 font-bold">{r.total}</td><td className="p-3 text-emerald-700 font-bold">{r.approved}</td><td className="p-3">{r.pending}</td><td className={`p-3 font-bold ${r.overdue ? 'text-red-600' : ''}`}>{r.overdue}</td><td className="p-3">{r.returned_rounds}</td></tr>))}
        {rows.length === 0 && <tr><td colSpan="7"><Empty>No assignments yet.</Empty></td></tr>}</tbody></table></Card>
  </>);
}
