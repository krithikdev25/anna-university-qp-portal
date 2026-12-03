import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { Card, fmt, PageTitle } from '../components/ui';

export default function Notifications() {
  const [items, setItems] = useState([]);
  useEffect(() => { api.get('/notifications').then((r) => { setItems(r.data.items); api.post('/notifications/read-all'); }); }, []);
  return (<>
    <PageTitle title="Notifications" />
    <Card className="divide-y divide-gray-100">
      {items.length === 0 && <p className="p-6 text-sm text-gray-400">Nothing yet.</p>}
      {items.map((n) => (
        <div key={n.id} className={`p-4 ${n.is_read ? '' : 'bg-blue-50/50'}`}>
          <p className="text-sm font-bold">{n.title}</p><p className="text-sm text-gray-600">{n.message}</p>
          <p className="text-[11px] text-gray-400 mt-1">{fmt(n.created_at)}</p>
        </div>))}
    </Card>
  </>);
}

export function History() {
  const [rows, setRows] = useState([]);
  useEffect(() => { api.get('/history').then((r) => setRows(r.data)); }, []);
  return (<>
    <PageTitle title="History" sub="Your recent actions" />
    <Card className="divide-y divide-gray-100">
      {rows.length === 0 && <p className="p-6 text-sm text-gray-400">No activity yet.</p>}
      {rows.map((r) => (<div key={r.id} className="p-3 flex gap-4 text-sm"><span className="w-40 text-gray-400 text-xs">{fmt(r.created_at)}</span><span className="w-44 font-bold">{r.action.replaceAll('_', ' ')}</span><span className="text-gray-600 truncate">{r.details}</span></div>))}
    </Card>
  </>);
}
