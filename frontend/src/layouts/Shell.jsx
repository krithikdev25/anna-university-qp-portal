import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Bell, BarChart3, BookOpen, ClipboardList, FileText, FolderOpen, Inbox, LayoutDashboard, LogOut, Send, User, Users, History } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const HOD = [
  ['/hod/dashboard', 'Dashboard', LayoutDashboard], ['/hod/papers', 'Question Papers', ClipboardList], ['/hod/new', 'Assign a Paper', Send],
  ['/hod/requests', 'Change Requests', Inbox, 'requests'], ['/hod/subjects', 'Subjects', BookOpen], ['/hod/staff', 'Staff', Users],
  ['/hod/template', 'Paper Template', FileText], ['/hod/docs', 'Reference Documents', FolderOpen], ['/hod/reports', 'Reports', BarChart3],
  ['/notifications', 'Notifications', Bell, 'unread'], ['/history', 'History', History], ['/profile', 'Profile', User],
];
const STAFF = [
  ['/staff/dashboard', 'Dashboard', LayoutDashboard], ['/staff/papers', 'My Assignments', ClipboardList], ['/staff/requests', 'My Requests', Inbox],
  ['/staff/docs', 'Reference Documents', FolderOpen], ['/notifications', 'Notifications', Bell, 'unread'], ['/history', 'History', History], ['/profile', 'Profile', User],
];

export function Shell({ children }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [badge, setBadge] = useState({ unread: 0, requests: 0 });

  useEffect(() => {
    api.get('/notifications').then((r) => setBadge((b) => ({ ...b, unread: r.data.unread }))).catch(() => {});
    if (user.role === 'HOD') {
      api.get('/hod/dashboard').then((r) => setBadge((b) => ({ ...b, requests: r.data.pending_requests + r.data.counts.SUBMITTED }))).catch(() => {});
    }
  }, [children]);

  const links = user.role === 'HOD' ? HOD : STAFF;

  return (
    <div className="flex min-h-screen bg-stone-50">
      <aside className="w-68 max-w-[272px] bg-[#122a4c] text-white flex flex-col shrink-0 border-r border-slate-800">
        <div className="p-4 border-b border-white/15">
          <div className="bg-white rounded-xl p-2.5 flex items-center gap-2.5 shadow">
            <img src="/au-crest.png" alt="Anna University" className="h-10 w-auto object-contain shrink-0" />
            <div className="min-w-0">
              <p className="font-serif text-sm font-bold text-[#122a4c] leading-tight">Anna University</p>
              <p className="text-[10px] font-bold text-[#a91d24] uppercase tracking-wider">QP Portal · R2021</p>
            </div>
          </div>
          <div className="mt-3.5 space-y-0.5">
            <p className="text-sm font-black truncate text-white">{user.name}</p>
            <p className="text-[11px] font-bold text-amber-300 truncate">
              {user.designation || (user.role === 'HOD' ? 'Professor & Head' : 'Assistant Professor')}
            </p>
            <p className="text-[11px] text-sky-100/90 truncate">{user.department || 'Department'}</p>
            <p className="text-[10px] text-sky-200/75 truncate">{user.college || 'Anna University Affiliated'}</p>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {links.map(([to, label, Icon, key]) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold transition ${
                  isActive ? 'bg-[#a91d24] text-white font-bold shadow-sm' : 'text-slate-200 hover:bg-white/10'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="flex-1 truncate">{label}</span>
              {key && badge[key] > 0 && (
                <span className="px-1.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">{badge[key]}</span>
              )}
            </NavLink>
          ))}
        </nav>
        <button
          onClick={() => {
            logout();
            nav('/login');
          }}
          className="m-3 flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold text-slate-200 hover:bg-white/10"
        >
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </aside>
      <main className="flex-1 p-6 md:p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
