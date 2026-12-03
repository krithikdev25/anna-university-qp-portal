import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Building2, Lock, Mail, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { errMsg } from '../components/ui';
import { home } from '../components/ProtectedRoute';

const CAMPUSES = [
  'CEG Campus, Guindy',
  'MIT Campus, Chromepet',
  'Regional Campus Coimbatore',
  'Regional Campus Madurai',
  'Regional Campus Tirunelveli',
  'Panimalar Engineering College',
  'Saveetha Engineering College',
  'Rajalakshmi Engineering College (REC)',
  'Rajalakshmi Institute of Technology (RIT)',
  'Jeppiaar Institute of Technology (JIT)',
  'Prince Shri Venkateshwara Padmavathy',
  'Easwari Engineering College',
  'Sri Sairam Engineering College',
  'SRM Valliammai Engineering College',
];

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(null);

  useEffect(() => {
    api.get('/auth/demo').then((r) => setDemo(r.data)).catch(() => {});
  }, []);

  const doLogin = async (email, password) => {
    setErr('');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      login(data.user, data.access_token);
      nav(home(data.user));
    } catch (x) {
      setErr(errMsg(x, 'Could not sign in. Is the backend running?'));
    } finally {
      setBusy(false);
    }
  };

  const icons = [ShieldCheck, UserCheck, Users];

  return (
    <div className="min-h-screen flex flex-col bg-white text-gray-900">
      {/* Official Anna University White Top Header (matching real AU portal) */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img src="/au-crest.png" alt="Anna University Crest" className="h-14 w-auto object-contain" />
            <div>
              <h1 className="text-2xl md:text-[26px] font-serif text-[#122a4c] leading-tight tracking-tight">
                Anna University
              </h1>
              <p className="text-xs font-semibold text-[#1e528a]">
                Centre for Academic Courses &amp; Examination Question Paper Portal · Chennai – 600 025
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded bg-[#a91d24] text-white text-xs font-bold shadow-sm">
              Official QP Portal (R2021)
            </span>
            <span className="hidden sm:inline-block px-3 py-1.5 rounded bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200">
              Affiliated &amp; Regional Campuses
            </span>
          </div>
        </div>

        {/* Official Crimson Sub-Navigation Strip */}
        <div className="bg-[#a91d24] text-white text-xs font-semibold">
          <div className="max-w-6xl mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-5">
              <span className="font-bold text-amber-200">Home</span>
              <span>University Campuses</span>
              <span>Affiliated Colleges</span>
              <span>R2021 Syllabus</span>
              <span>Question Paper Setting</span>
              <span>HOD Review</span>
            </div>
            <span className="text-[11px] text-rose-100">Progress Through Knowledge</span>
          </div>
        </div>
      </header>

      {/* Hero Banner with Real CEG Clock Tower & Thiruvalluvar Statue Photo */}
      <div className="relative flex-1 flex items-center justify-center py-8 px-4 overflow-hidden bg-slate-900">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/au-campus-bg.jpg')" }}
        />
        <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[1px]" />

        <div className="relative z-10 w-full max-w-5xl grid md:grid-cols-12 bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-200">
          {/* Left Campus Showcase Card with Real CEG Photo */}
          <div className="md:col-span-5 bg-slate-50 border-r border-gray-200 p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-1 h-6 bg-[#a91d24] rounded-full" />
                <h2 className="text-base font-black uppercase tracking-wide text-[#122a4c]">
                  Anna University
                </h2>
              </div>
              <div className="rounded-xl overflow-hidden border border-gray-200 shadow-sm mb-4">
                <img
                  src="/au-campus.jpg"
                  alt="College of Engineering Guindy, Anna University"
                  className="w-full h-44 object-cover"
                />
              </div>
              <p className="text-xs text-gray-600 leading-relaxed">
                Established on 4th September, 1978, Anna University coordinates academic standards and examinations across constituent campuses, regional campuses, and affiliated engineering colleges.
              </p>
              <div className="mt-4 pt-3 border-t border-gray-200">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#a91d24] mb-2 flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5" /> Participating Campuses &amp; Colleges
                </p>
                <div className="flex flex-wrap gap-1">
                  {CAMPUSES.map((c) => (
                    <span
                      key={c}
                      className="text-[10px] bg-white border border-gray-200 px-2 py-0.5 rounded text-gray-700 font-medium"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <p className="text-[10px] text-gray-400 mt-4">
              Your college name, department &amp; designation load automatically on sign-in.
            </p>
          </div>

          {/* Right Sign-in Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              doLogin(f.email, f.password);
            }}
            className="md:col-span-7 p-7 md:p-9 space-y-4 flex flex-col justify-center"
          >
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-[#a91d24]">
                Faculty &amp; HOD Portal Access
              </span>
              <h3 className="text-2xl font-black text-[#122a4c] mt-0.5">Sign in to QP Portal</h3>
              <p className="text-xs text-gray-500 mt-1">
                Use your official institutional email (e.g., SRM Valliammai, Sri Sairam, AU Regional Campuses, CEG, MIT).
              </p>
            </div>

            {err && (
              <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-lg">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{err}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                Institutional Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="email"
                  required
                  value={f.email}
                  onChange={(e) => setF({ ...f, email: e.target.value })}
                  placeholder="hod.cse@panimalar.ac.in, hod.it@saveetha.ac.in, hod.ece@rajalakshmi.edu.in"
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-300 rounded-lg text-sm focus:bg-white focus:ring-2 focus:ring-[#a91d24] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="password"
                  required
                  value={f.password}
                  onChange={(e) => setF({ ...f, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-300 rounded-lg text-sm focus:bg-white focus:ring-2 focus:ring-[#a91d24] outline-none"
                />
              </div>
            </div>

            <button
              disabled={busy}
              className="w-full flex items-center justify-center gap-2 py-3 bg-[#a91d24] hover:bg-[#88151b] text-white text-sm font-bold rounded-lg transition disabled:opacity-60 shadow"
            >
              {busy ? 'Signing in…' : 'Log in'} <ArrowRight className="w-4 h-4" />
            </button>

            {demo && (
              <div className="pt-3 border-t border-gray-200">
                <p className="text-[11px] font-black uppercase tracking-wider text-gray-500 text-center mb-2.5">
                  Quick Demo Login
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {demo.accounts.map((a, i) => {
                    const I = icons[i] || Users;
                    return (
                      <button
                        type="button"
                        key={a.email}
                        disabled={busy}
                        onClick={() => doLogin(a.email, demo.password)}
                        title={`${a.name} (${a.email})`}
                        className="flex flex-col items-center gap-1 px-2 py-2.5 rounded-xl border border-gray-200 hover:border-[#a91d24] hover:bg-rose-50/70 text-center transition disabled:opacity-60"
                      >
                        <I className="w-4 h-4 text-[#a91d24]" />
                        <span className="text-[10px] font-black leading-tight text-gray-800">{a.label}</span>
                        <span className="text-[10px] text-gray-500 truncate w-full">{a.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </form>
        </div>
      </div>

      <footer className="bg-[#122a4c] text-slate-200 text-center text-[11px] py-2.5">
        Anna University, Chennai – 600 025 · Affiliated Institutions &amp; Regional Campuses Question Paper Portal
      </footer>
    </div>
  );
}
