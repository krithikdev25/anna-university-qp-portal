import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { btnGhost, btnPrimary, Card, errMsg, inputCls, Msg, PageTitle } from '../../components/ui';

const blank = { code: '', name: '', semester: '', regulation: '2021', degree: '' };
export default function Subjects() {
  const [rows, setRows] = useState([]); const [f, setF] = useState(blank); const [edit, setEdit] = useState(null);
  const [sem, setSem] = useState(''); const [err, setErr] = useState('');
  const load = () => api.get('/hod/subjects').then((r) => setRows(r.data));
  useEffect(() => { load(); }, []);
  const save = async (e) => {
    e.preventDefault(); setErr('');
    try { edit ? await api.put(`/hod/subjects/${edit}`, f) : await api.post('/hod/subjects', f); setF(blank); setEdit(null); load(); } catch (x) { setErr(errMsg(x)); }
  };
  const sems = [...new Set(rows.map((r) => r.semester))].sort((a, b) => a - b);
  const shown = rows.filter((r) => !sem || r.semester === sem);
  return (<>
    <PageTitle title="Subjects" sub={`${rows.length} subjects`} />
    <Card className="p-5 mb-5">
      <form onSubmit={save} className="grid grid-cols-2 md:grid-cols-6 gap-2 items-end">
        <input className={inputCls} placeholder="Code" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} required />
        <input className={`${inputCls} md:col-span-2`} placeholder="Subject name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
        <input className={inputCls} placeholder="Semester" value={f.semester} onChange={(e) => setF({ ...f, semester: e.target.value })} required />
        <input className={inputCls} placeholder="Regulation" value={f.regulation || ''} onChange={(e) => setF({ ...f, regulation: e.target.value })} />
        <div className="flex gap-1"><button className={btnPrimary}>{edit ? 'Save' : 'Add'}</button>{edit && <button type="button" className={btnGhost} onClick={() => { setEdit(null); setF(blank); }}>✕</button>}</div>
      </form><div className="mt-2"><Msg error={err} /></div>
    </Card>
    <div className="mb-3"><select className={`${inputCls} max-w-[160px]`} value={sem} onChange={(e) => setSem(e.target.value)}><option value="">All semesters</option>{sems.map((s) => <option key={s} value={s}>Semester {s}</option>)}</select></div>
    <Card className="overflow-x-auto"><table className="w-full text-sm">
      <thead className="bg-gray-50 text-[11px] uppercase text-gray-500"><tr>{['Code', 'Subject', 'Sem', 'Reg.', ''].map((h) => <th key={h} className="text-left p-3">{h}</th>)}</tr></thead>
      <tbody>{shown.map((s) => (<tr key={s.id} className="border-t border-gray-100"><td className="p-3 font-bold">{s.code}</td><td className="p-3">{s.name}</td><td className="p-3">{s.semester}</td><td className="p-3">{s.regulation}</td>
        <td className="p-3 text-right space-x-3 whitespace-nowrap"><button className="text-xs font-bold text-blue-700" onClick={() => { setEdit(s.id); setF({ code: s.code, name: s.name, semester: s.semester, regulation: s.regulation || '', degree: s.degree || '' }); window.scrollTo(0, 0); }}>Edit</button>
          <button className="text-xs font-bold text-red-600" onClick={() => window.confirm(`Delete ${s.code}?`) && api.delete(`/hod/subjects/${s.id}`).then(load)}>Delete</button></td></tr>))}</tbody>
    </table></Card>
  </>);
}
