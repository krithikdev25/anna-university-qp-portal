import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { btnPrimary, errMsg, inputCls, Msg } from '../components/ui';

export default function Accept() {
  const { token } = useParams();
  const { login } = useAuth();
  const nav = useNavigate();
  const [info, setInfo] = useState(null);
  const [name, setName] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { api.get(`/auth/invite/${token}`).then((r) => { setInfo(r.data); setName(r.data.name); }).catch((e) => setErr(errMsg(e, 'Invalid link.'))); }, [token]);
  const go = async (e) => {
    e.preventDefault(); setErr('');
    try { const { data } = await api.post('/auth/accept-invite', { token, password: pw, name }); login(data.user, data.access_token); nav('/staff/dashboard'); }
    catch (x) { setErr(errMsg(x)); }
  };
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <form onSubmit={go} className="bg-white w-full max-w-sm rounded-2xl shadow-lg border border-gray-200 p-8 space-y-4">
        <img src="/au-official-lockup.png" alt="Anna University" className="h-12 mx-auto" />
        <h1 className="text-xl font-black text-center">Activate your account</h1>
        <Msg error={err} />
        {info && (<>
          <p className="text-sm text-gray-600 text-center">{info.email}<br /><span className="text-xs text-gray-400">{info.college}</span></p>
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" required />
          <input className={inputCls} type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Choose a password (10+ characters)" required />
          <button className={`${btnPrimary} w-full`}>Set password and continue</button>
        </>)}
      </form>
    </div>
  );
}
