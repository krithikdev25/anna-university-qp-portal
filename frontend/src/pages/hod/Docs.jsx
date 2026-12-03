import React, { useEffect, useRef, useState } from 'react';
import api from '../../services/api';
import { btnPrimary, Card, downloadBlob, Empty, errMsg, fmt, inputCls, Msg, PageTitle } from '../../components/ui';

export default function Docs() {
  const [rows, setRows] = useState([]); const [title, setTitle] = useState(''); const [err, setErr] = useState(''); const [ok, setOk] = useState(''); const ref = useRef();
  const load = () => api.get('/hod/docs').then((r) => setRows(r.data));
  useEffect(() => { load(); }, []);
  const up = async (e) => { const f = e.target.files[0]; if (!f) return; setErr(''); setOk('');
    const fd = new FormData(); fd.append('title', title || f.name); fd.append('file', f);
    try { await api.post('/hod/docs', fd); setTitle(''); setOk('Shared with every staff member you have assigned papers to.'); load(); } catch (x) { setErr(errMsg(x)); } e.target.value = ''; };
  return (<>
    <PageTitle title="Reference documents" sub="Syllabus, question paper pattern, guidelines — visible to the staff you assign papers to" />
    <Msg error={err} ok={ok} />
    <Card className="p-5 mb-5 flex flex-wrap gap-2 items-center"><input className={`${inputCls} max-w-sm`} placeholder="Title (e.g. R2021 CAT pattern)" value={title} onChange={(e) => setTitle(e.target.value)} />
      <input ref={ref} type="file" className="hidden" onChange={up} /><button className={btnPrimary} onClick={() => ref.current.click()}>Choose file and share</button></Card>
    <Card className="divide-y divide-gray-100">{rows.length === 0 && <Empty>No documents yet.</Empty>}
      {rows.map((d) => (<div key={d.id} className="p-4 flex items-center justify-between"><div><p className="font-bold text-sm">{d.title}</p><p className="text-xs text-gray-400">{d.file_name} · {fmt(d.created_at)}</p></div>
        <div className="space-x-3"><button className="text-xs font-bold text-blue-700" onClick={() => downloadBlob(api, `/docs/${d.id}/file`, d.file_name)}>Download</button>
          <button className="text-xs font-bold text-red-600" onClick={() => window.confirm('Delete this document?') && api.delete(`/hod/docs/${d.id}`).then(load)}>Delete</button></div></div>))}</Card>
  </>);
}
