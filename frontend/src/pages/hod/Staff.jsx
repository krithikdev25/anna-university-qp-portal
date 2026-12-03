import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { btnPrimary, Card, errMsg, inputCls, Msg, PageTitle } from '../../components/ui';

const blank = { email: '', name: '', college: '', department: '' };
export default function Staff() {
  const [rows, setRows] = useState([]); const [f, setF] = useState(blank); const [q, setQ] = useState('');
  const [err, setErr] = useState(''); const [info, setInfo] = useState(null);
  const load = () => api.get('/hod/staff').then((r) => setRows(r.data));
  useEffect(() => { load(); }, []);
  const add = async (e) => { e.preventDefault(); setErr(''); setInfo(null);
    try { const { data } = await api.post('/hod/staff', f); setF(blank); setInfo(data.invite_link); load(); } catch (x) { setErr(errMsg(x)); } };
  const shown = rows.filter((r) => !q || `${r.name} ${r.email} ${r.college}`.toLowerCase().includes(q.toLowerCase()));
  return (<>
    <PageTitle title="Staff" sub="People who can receive your question papers — from any college" />
    <Card className="p-5 mb-5">
      <form onSubmit={add} className="grid grid-cols-2 md:grid-cols-5 gap-2 items-end">
        <input className={inputCls} type="email" placeholder="E-mail" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
        <input className={inputCls} placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input className={inputCls} placeholder="College (blank = yours)" value={f.college} onChange={(e) => setF({ ...f, college: e.target.value })} />
        <input className={inputCls} placeholder="Department" value={f.department} onChange={(e) => setF({ ...f, department: e.target.value })} />
        <button className={btnPrimary}>Add staff</button>
      </form>
      <div className="mt-2"><Msg error={err} />{info && <input readOnly className={`${inputCls} text-xs`} value={info} onFocus={(e) => e.target.select()} />}</div>
    </Card>
    <input className={`${inputCls} max-w-xs mb-3`} placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
    <Card className="overflow-x-auto"><table className="w-full text-sm">
      <thead className="bg-gray-50 text-[11px] uppercase text-gray-500"><tr>{['Name', 'E-mail', 'College', 'Papers', 'Account', ''].map((h) => <th key={h} className="text-left p-3">{h}</th>)}</tr></thead>
      <tbody>{shown.map((s) => (<tr key={s.id} className="border-t border-gray-100"><td className="p-3 font-bold">{s.name}</td><td className="p-3">{s.email}</td><td className="p-3">{s.college}</td>
        <td className="p-3">{s.approved}/{s.papers}</td>
        <td className="p-3">{s.pending_invite ? <span className="text-xs font-bold text-amber-700">Invited</span> : <span className="text-xs font-bold text-emerald-700">Active</span>}</td>
        <td className="p-3 text-right space-x-3 whitespace-nowrap">
          {s.pending_invite && <button className="text-xs font-bold text-blue-700" onClick={() => api.post(`/hod/staff/${s.id}/invite`).then((r) => setInfo(r.data.invite_link)).catch((x) => setErr(errMsg(x)))}>Resend invite</button>}
          <button className="text-xs font-bold text-red-600" onClick={() => window.confirm(`Remove ${s.name} from your list?`) && api.delete(`/hod/staff/${s.id}`).then(load).catch((x) => setErr(errMsg(x)))}>Remove</button></td></tr>))}</tbody>
    </table></Card>
  </>);
}
