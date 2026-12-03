import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { Card, downloadBlob, Empty, fmt, PageTitle } from '../../components/ui';

export default function StaffDocs() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api.get('/staff/docs').then((r) => setRows(r.data)); }, []);
  return (<>
    <PageTitle title="Reference documents" sub="Syllabus, patterns and guidelines shared by the HODs who assigned you papers" />
    <Card className="divide-y divide-gray-100">{rows.length === 0 && <Empty>Nothing shared yet.</Empty>}
      {rows.map((d) => (<div key={d.id} className="p-4 flex items-center justify-between"><div><p className="font-bold text-sm">{d.title}</p><p className="text-xs text-gray-400">{d.hod} · {d.file_name} · {fmt(d.created_at)}</p></div>
        <button className="text-xs font-bold text-blue-700" onClick={() => downloadBlob(api, `/docs/${d.id}/file`, d.file_name)}>Download</button></div>))}</Card>
  </>);
}
