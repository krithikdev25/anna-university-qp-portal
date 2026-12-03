import React from 'react';

export const STATUS = {
  ASSIGNED: ['Assigned', 'bg-sky-100 text-sky-800'],
  IN_PROGRESS: ['In progress', 'bg-amber-100 text-amber-800'],
  SUBMITTED: ['Submitted', 'bg-violet-100 text-violet-800'],
  RETURNED: ['Returned', 'bg-rose-100 text-rose-800'],
  APPROVED: ['Approved', 'bg-emerald-100 text-emerald-800'],
  REJECTED: ['Rejected', 'bg-red-100 text-red-800'],
  CANCELLED: ['Cancelled', 'bg-gray-200 text-gray-600'],
};
export const Badge = ({ status, overdue }) => {
  const [label, cls] = STATUS[status] || [status, 'bg-gray-100 text-gray-700'];
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${cls}`}>{label}</span>
      {overdue && <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-600 text-white">Overdue</span>}
    </span>
  );
};
export const fmt = (d) => (d ? new Date(d + (/[zZ]|[+-]\d\d:?\d\d$/.test(d) ? '' : 'Z')).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—');
export const errMsg = (e, d = 'Something went wrong.') => {
  const x = e?.response?.data?.detail;
  return typeof x === 'string' ? x : Array.isArray(x) ? x.map((i) => i.msg).join('; ') : d;
};
export const Card = ({ children, className = '' }) => (
  <div className={`bg-white rounded-2xl border border-gray-200 shadow-sm ${className}`}>{children}</div>
);
export const PageTitle = ({ title, sub, right }) => (
  <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
    <div>
      <h1 className="text-2xl font-black text-gray-900">{title}</h1>
      {sub && <p className="text-sm text-gray-500 mt-0.5">{sub}</p>}
    </div>
    {right}
  </div>
);
export const Msg = ({ error, ok }) => (
  <>
    {error && <p className="mb-3 p-3 rounded-lg bg-red-50 border border-red-200 text-sm font-semibold text-red-700">{error}</p>}
    {ok && <p className="mb-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-700">{ok}</p>}
  </>
);
export const inputCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white';
export const btn = 'px-4 py-2 rounded-lg text-sm font-bold transition disabled:opacity-50';
export const btnPrimary = `${btn} bg-[#a91d24] hover:bg-[#88151b] text-white`;
export const btnGhost = `${btn} bg-white border border-gray-300 hover:bg-gray-50 text-gray-700`;
export const toLocalInput = (d) => { const x = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return x.toISOString().slice(0, 16); };

export const downloadBlob = async (api, url, name) => {
  const r = await api.get(url, { responseType: 'blob' });
  const u = URL.createObjectURL(r.data); const a = document.createElement('a'); a.href = u; a.download = name; a.click(); URL.revokeObjectURL(u);
};
export const Empty = ({ children }) => <p className="p-8 text-center text-sm text-gray-400">{children}</p>;
export const Stat = ({ n, label, tone = 'text-gray-900', to }) => (
  <Card className="p-4"><p className={`text-3xl font-black ${tone}`}>{n}</p><p className="text-[11px] font-bold text-gray-500 uppercase">{label}</p></Card>
);

export const Banner = ({ title, sub }) => (
  <div className="relative rounded-2xl overflow-hidden mb-6 h-36 shadow-sm border border-gray-200">
    <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url('/au-campus.jpg')" }} />
    <div className="absolute inset-0 bg-gradient-to-r from-[#122a4c]/90 via-[#122a4c]/70 to-[#a91d24]/35" />
    <div className="relative h-full flex flex-col justify-center px-7 text-white"><h1 className="text-2xl font-black">{title}</h1>{sub && <p className="text-sm text-slate-200 mt-1">{sub}</p>}</div>
  </div>
);
