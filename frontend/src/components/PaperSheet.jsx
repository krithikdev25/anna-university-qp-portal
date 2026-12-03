import React, { useState } from 'react';

const HEAD = ['college', 'autonomous', 'department', 'exam_title', 'semester_line', 'subject_line', 'regulation', 'branch_year_sem'];
const set = (obj, path, v) => { const c = JSON.parse(JSON.stringify(obj)); let o = c; path.slice(0, -1).forEach((k) => { o = o[k]; }); o[path[path.length - 1]] = v; return c; };

function Field({ value, onChange, edit, area, className = '', placeholder }) {
  if (!edit) return <span className={`whitespace-pre-wrap ${className}`}>{value || <i className="text-gray-300">—</i>}</span>;
  const cls = `w-full bg-white border border-dashed border-gray-300 focus:border-blue-500 rounded px-1.5 py-1 outline-none ${className}`;
  return area
    ? <textarea value={value || ''} onChange={(e) => onChange(e.target.value)} rows={2} placeholder={placeholder} className={`${cls} resize-y`} />
    : <input value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cls} />;
}

function Q({ q, edit, onChange, label, marks, mkey, onMark }) {
  const [open, setOpen] = useState(false);
  const note = marks && marks[mkey];
  const canMark = !!onMark && !edit;
  return (
    <div className={`py-2 border-b border-gray-100 ${note !== undefined ? 'bg-red-50/60' : ''}`}>
      <div className="flex gap-3">
        <span className="w-14 shrink-0 font-bold text-sm">{label}</span>
        <div className={`flex-1 ${canMark ? 'cursor-pointer hover:bg-yellow-50 rounded' : ''}`} onClick={canMark ? () => setOpen(!open) : undefined} title={canMark ? 'Click to mark this line' : undefined}>
          {edit ? <Field area edit value={q.text} onChange={(v) => onChange({ ...q, text: v })} placeholder="Type the question" />
            : <span className={`whitespace-pre-wrap ${note !== undefined ? 'underline decoration-red-600 decoration-2 underline-offset-4' : ''}`}>{q.text || <i className="text-gray-300">—</i>}</span>}
        </div>
        <div className="w-14 shrink-0 text-center"><Field edit={edit} value={q.btl} onChange={(v) => onChange({ ...q, btl: v })} placeholder="BTL" className="text-center text-xs" /></div>
        <div className="w-14 shrink-0 text-center"><Field edit={edit} value={q.co} onChange={(v) => onChange({ ...q, co: v })} placeholder="CO" className="text-center text-xs" /></div>
        {q.marks !== undefined && <div className="w-12 shrink-0 text-center"><Field edit={edit} value={q.marks} onChange={(v) => onChange({ ...q, marks: v })} className="text-center text-xs" /></div>}
      </div>
      {note !== undefined && !open && <p className="ml-[68px] mt-1 text-xs font-sans font-bold text-red-600">✎ {note || 'Needs a change'}</p>}
      {canMark && open && (
        <div className="ml-[68px] mt-2 flex gap-2 font-sans">
          <input autoFocus defaultValue={note || ''} placeholder="What should change in this line?" className="flex-1 border border-red-300 rounded px-2 py-1 text-xs outline-none"
            onKeyDown={(e) => { if (e.key === 'Enter') { onMark(mkey, e.target.value || 'Needs a change'); setOpen(false); } }} id={`m-${mkey}`} />
          <button className="px-2 py-1 text-xs font-bold bg-red-600 text-white rounded" onClick={() => { onMark(mkey, document.getElementById(`m-${mkey}`).value || 'Needs a change'); setOpen(false); }}>Mark</button>
          {note !== undefined && <button className="px-2 py-1 text-xs font-bold border rounded" onClick={() => { onMark(mkey, null); setOpen(false); }}>Clear</button>}
        </div>)}
    </div>
  );
}

/** The paper laid out like the HOD's template. `edit` for the author, `onMark` lets the HOD underline lines in red. */
export default function PaperSheet({ content, edit, onChange, marks, onMark }) {
  if (!content) return null;
  const h = content.header || {};
  const upd = (path, v) => onChange && onChange(set(content, path, v));
  const nA = content.part_a.questions.length;
  return (
    <div className="bg-white border border-gray-300 rounded-xl p-6 md:p-10 font-serif text-gray-900 max-w-4xl mx-auto shadow-sm select-text relative overflow-hidden">
      {!edit && <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-6xl font-black text-gray-100 -rotate-25 select-none">CONFIDENTIAL</div>}
      <div className="relative">
        <div className="text-center space-y-1">
          <div className="flex items-center justify-between text-xs font-sans text-gray-600">
            <span>Question Paper Code: <Field edit={edit} value={h.qp_code} onChange={(v) => upd(['header', 'qp_code'], v)} className="inline-block w-28" /></span>
            <span>Reg. No: ____________</span>
          </div>
          {HEAD.map((k) => (
            <div key={k} className={k === 'college' ? 'text-lg font-bold' : k === 'exam_title' ? 'font-bold underline' : 'text-sm font-semibold'}>
              <Field edit={edit} value={h[k]} onChange={(v) => upd(['header', k], v)} className="text-center" />
            </div>))}
          <div className="flex flex-wrap justify-between gap-2 text-sm font-semibold pt-2">
            <span>Date: <Field edit={edit} value={h.date} onChange={(v) => upd(['header', 'date'], v)} className="inline-block w-36" /></span>
            <span>Time: <Field edit={edit} value={h.duration} onChange={(v) => upd(['header', 'duration'], v)} className="inline-block w-28" /></span>
            <span><Field edit={edit} value={h.max_marks} onChange={(v) => upd(['header', 'max_marks'], v)} className="inline-block w-44" /></span>
          </div>
          <div className="text-sm italic"><Field edit={edit} value={h.instruction} onChange={(v) => upd(['header', 'instruction'], v)} className="text-center" /></div>
        </div>
        <div className="flex gap-3 mt-6 text-[11px] font-sans font-bold text-gray-400 uppercase">
          <span className="w-14">Q.No</span><span className="flex-1">Question</span><span className="w-14 text-center">BTL</span><span className="w-14 text-center">CO</span>
        </div>
        <h3 className="text-center font-bold my-2"><Field edit={edit} value={content.part_a.title} onChange={(v) => upd(['part_a', 'title'], v)} className="text-center" /></h3>
        {content.part_a.questions.map((q, i) => (
          <Q key={i} q={q} edit={edit} label={`${i + 1}.`} marks={marks} mkey={`a:${i}`} onMark={onMark} onChange={(v) => upd(['part_a', 'questions', i], v)} />))}
        <h3 className="text-center font-bold mt-6 mb-2"><Field edit={edit} value={content.part_b.title} onChange={(v) => upd(['part_b', 'title'], v)} className="text-center" /></h3>
        {content.part_b.questions.map((item, i) => (
          <div key={i} className="mb-3">
            {['a', 'b'].map((o, oi) => (
              <React.Fragment key={o}>
                {item[o].map((q, j) => (
                  <Q key={j} q={q} edit={edit} label={`${i + nA + 1}. ${o})`} marks={marks} mkey={`b:${i}:${o}:${j}`} onMark={onMark}
                    onChange={(v) => upd(['part_b', 'questions', i, o, j], v)} />))}
                {oi === 0 && <p className="text-center text-xs font-sans font-bold text-gray-400 my-1">(OR)</p>}
              </React.Fragment>))}
          </div>))}
      </div>
    </div>
  );
}
