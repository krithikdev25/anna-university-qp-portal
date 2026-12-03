import React, { useEffect, useRef, useState } from 'react';
import api from '../../services/api';
import { btnGhost, btnPrimary, Card, errMsg, inputCls, Msg, PageTitle } from '../../components/ui';

const HEAD = [['college', 'College'], ['autonomous', 'Autonomous line'], ['department', 'Department line'], ['exam_title', 'Exam title'], ['semester_line', 'Semester line'],
  ['subject_line', 'Subject line'], ['regulation', 'Regulation'], ['branch_year_sem', 'Branch / year / semester'], ['duration', 'Duration'], ['max_marks', 'Maximum marks'], ['instruction', 'Instruction']];

export default function Template() {
  const [t, setT] = useState(null); const [file, setFile] = useState(null); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const ref = useRef();
  const load = () => api.get('/hod/template').then((r) => { setT(r.data.template); setFile(r.data.file); });
  useEffect(() => { load(); }, []);
  const upload = async (e) => {
    const fl = e.target.files[0]; if (!fl) return; setErr(''); setOk('');
    const fd = new FormData(); fd.append('file', fl);
    try { const { data } = await api.post('/hod/template/upload', fd); setT(data.template); setFile(data.file); setOk(`Template read from ${data.file}. Check the lines below.`); } catch (x) { setErr(errMsg(x)); }
    e.target.value = '';
  };
  const save = async () => { setErr(''); setOk(''); try { await api.put('/hod/template', t); setOk('Template saved. New assignments use it.'); } catch (x) { setErr(errMsg(x)); } };
  const down = async () => { const r = await api.get('/hod/template/file', { responseType: 'blob' }); const u = URL.createObjectURL(r.data); const a = document.createElement('a'); a.href = u; a.download = file || 'template.docx'; a.click(); };
  if (!t) return null;
  const sh = (sec, k, v) => setT({ ...t, [sec]: { ...t[sec], [k]: v } });
  return (<>
    <PageTitle title="Paper template" sub="Upload your Word template; staff type their questions into this layout" />
    <Msg error={err} ok={ok} />
    <Card className="p-5 mb-5 flex flex-wrap items-center gap-3">
      <input ref={ref} type="file" accept=".docx" className="hidden" onChange={upload} />
      <button className={btnPrimary} onClick={() => ref.current.click()}>Upload Word template (.docx)</button>
      {file && <><span className="text-sm text-gray-600">Current file: <b>{file}</b></span><button className={btnGhost} onClick={down}>Download it</button></>}
      <p className="text-xs text-gray-400 w-full">Heading lines, “PART A / PART B” titles and the number of questions are read from the file. Subject, exam, semester and regulation are filled automatically for every paper.</p>
    </Card>
    <Card className="p-5 space-y-3">
      <h2 className="text-sm font-black uppercase text-gray-600">Heading</h2>
      <div className="grid md:grid-cols-2 gap-3">{HEAD.map(([k, l]) => (
        <label key={k}><span className="text-[11px] font-black uppercase text-gray-500">{l}</span><input className={inputCls} value={t.header[k] || ''} onChange={(e) => sh('header', k, e.target.value)} /></label>))}</div>
      <div className="grid md:grid-cols-2 gap-3 pt-2">
        {[['part_a', 'Part A'], ['part_b', 'Part B']].map(([k, l]) => (<div key={k} className="grid grid-cols-4 gap-2">
          <label className="col-span-3"><span className="text-[11px] font-black uppercase text-gray-500">{l} title</span><input className={inputCls} value={t[k].title} onChange={(e) => sh(k, 'title', e.target.value)} /></label>
          <label><span className="text-[11px] font-black uppercase text-gray-500">Questions</span><input type="number" min="1" max="20" className={inputCls} value={t[k].count} onChange={(e) => sh(k, 'count', Number(e.target.value))} /></label></div>))}
      </div>
      <p className="text-[11px] text-gray-400">Placeholders: {'{department} {code} {name} {regulation} {degree} {year} {semester} {term}'}</p>
      <button className={btnPrimary} onClick={save}>Save template</button>
    </Card>
  </>);
}
