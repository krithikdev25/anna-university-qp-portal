import React, { useState, useEffect } from "react";
import {
  LayoutDashboard, Calendar, BookOpen, FilePlus2, Users, Clock,
  Download, FileEdit, FolderOpen, History, Bell, UserCircle,
  Lock, Upload, ShieldCheck, LogOut, ArrowRight, FileText, Eye, CheckCircle2, Building2
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "https://anna-university-qp-portal-1.onrender.com";

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("au_qp_token") || "");
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("au_qp_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [screen, setScreen] = useState(token ? "dashboard" : "home");
  const [tab, setTab] = useState("dashboard");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");

  const [dashboard, setDashboard] = useState({ papers: [], summary: {}, dept_stats: [], colleges: [] });
  const [staffList, setStaffList] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [refDocs, setRefDocs] = useState([]);
  const [modReqs, setModReqs] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [selectedTimelineQP, setSelectedTimelineQP] = useState(null);
  const [toast, setToast] = useState("");

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  };

  const apiFetch = async (path, options = {}) => {
    const headers = { ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (!(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Request failed" }));
      throw new Error(err.detail || "Request failed");
    }
    return res;
  };

  const loadAll = async () => {
    if (!token) return;
    try {
      const [dRes, sRes, subRes, refRes, modRes, notRes, audRes] = await Promise.all([
        apiFetch("/api/dashboard"),
        apiFetch("/api/staff"),
        apiFetch("/api/subjects"),
        apiFetch("/api/reference-docs"),
        apiFetch("/api/modification-requests"),
        apiFetch("/api/notifications"),
        apiFetch("/api/audit"),
      ]);
      setDashboard(await dRes.json());
      setStaffList(await sRes.json());
      setSubjects(await subRes.json());
      setRefDocs(await refRes.json());
      setModReqs(await modRes.json());
      setNotifications(await notRes.json());
      setAuditLogs(await audRes.json());
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (token) loadAll();
  }, [token]);

  const handleLogin = async (loginEmail, loginPw) => {
    setAuthError("");
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPw }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Login failed");
      localStorage.setItem("au_qp_token", data.token);
      localStorage.setItem("au_qp_user", JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      setScreen("dashboard");
      setTab("dashboard");
    } catch (e) {
      setAuthError(e.message);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("au_qp_token");
    localStorage.removeItem("au_qp_user");
    setToken("");
    setUser(null);
    setScreen("home");
  };

  const downloadBlob = async (url, fallbackName) => {
    try {
      const res = await apiFetch(url);
      const blob = await res.blob();
      const disp = res.headers.get("Content-Disposition") || "";
      const match = disp.match(/filename="(.+)"/);
      const fname = match ? match[1] : fallbackName;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = fname;
      link.click();
    } catch (e) {
      notify(e.message);
    }
  };

  if (!token && screen === "home") {
    return (
      <div className="min-h-screen bg-slate-50 relative overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-10 pointer-events-none"
          style={{ backgroundImage: "url('/images/ceg-campus.jpg')" }}
        />

        <header className="relative z-10 bg-white/95 backdrop-blur border-b px-8 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <img src="/images/au-logo.png" alt="Anna University Centre for Distance Education" className="h-12 w-auto object-contain" />
            <div className="hidden sm:block border-l pl-4">
              <div className="font-bold text-base text-slate-900">QP Portal</div>
              <div className="text-xs text-slate-500">Anna University · Centre for Distance Education - Online Cell</div>
            </div>
          </div>

          <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#home" className="hover:text-slate-900">Home</a>
            <a href="#workflow" className="hover:text-slate-900">Workflow</a>
            <a href="#updates" className="hover:text-slate-900">Updates</a>
            <button
              onClick={() => setScreen("login")}
              className="bg-slate-900 text-white px-5 py-2 rounded-lg font-semibold hover:bg-slate-800"
            >
              Login
            </button>
          </nav>
        </header>

        <main id="home" className="relative z-10 max-w-6xl mx-auto px-6 py-14">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border shadow-sm text-slate-700 text-xs font-semibold mb-5">
                <ShieldCheck className="w-4 h-4 text-blue-700" /> Secure Question Paper Management · PostgreSQL Backed
              </span>
              <h1 className="text-5xl font-extrabold text-slate-900 leading-[1.1] mb-5">
                Question Paper Approval Portal
              </h1>
              <p className="text-slate-600 text-lg leading-relaxed mb-8">
                The official platform of Anna University Centre for Distance Education for preparing,
                verifying and approving internal and semester question papers across 14 colleges and 11 departments — encrypted, versioned and fully audited.
              </p>
              <div className="flex flex-wrap gap-4">
                <button
                  onClick={() => setScreen("login")}
                  className="bg-slate-900 text-white px-6 py-3.5 rounded-xl font-semibold flex items-center gap-2 hover:bg-slate-800 shadow-sm"
                >
                  Login to Portal <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#workflow"
                  className="bg-white border text-slate-800 px-6 py-3.5 rounded-xl font-semibold hover:bg-slate-100"
                >
                  How it works
                </a>
              </div>
            </div>

            <div className="relative">
              <div className="rounded-3xl overflow-hidden shadow-xl border-4 border-white bg-white">
                <img
                  src="/images/ceg-campus.jpg"
                  alt="Anna University CEG Campus"
                  className="w-full h-[360px] object-cover"
                />
              </div>
              <div className="absolute -bottom-6 -left-6 bg-white px-6 py-4 rounded-2xl shadow-lg border">
                <div className="text-3xl font-extrabold text-slate-900">14 Colleges · 11 Depts</div>
                <div className="text-xs font-medium text-slate-500">Unified on one PostgreSQL portal</div>
              </div>
            </div>
          </div>

          <section id="updates" className="mt-20 bg-white/95 rounded-3xl p-8 border shadow-sm">
            <h2 className="font-bold text-lg text-slate-900 mb-5">Updates & Announcements</h2>
            <div className="grid md:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl border bg-slate-50">
                <span className="text-xs font-bold px-2.5 py-1 rounded bg-blue-100 text-blue-800">Exam</span>
                <div className="font-bold text-sm mt-2">Odd Semester 2026–27</div>
                <p className="text-xs text-slate-500 mt-1">CAT 1, CAT 2 & Semester QP submission active across 14 constituent colleges.</p>
              </div>
              <div className="p-4 rounded-2xl border bg-slate-50">
                <span className="text-xs font-bold px-2.5 py-1 rounded bg-emerald-100 text-emerald-800">Template Rule</span>
                <div className="font-bold text-sm mt-2">HOD Blank Word Template (.docx)</div>
                <p className="text-xs text-slate-500 mt-1">Staff must type questions strictly inside HOD's Blank DOCX template.</p>
              </div>
              <div className="p-4 rounded-2xl border bg-slate-50">
                <span className="text-xs font-bold px-2.5 py-1 rounded bg-purple-100 text-purple-800">PostgreSQL + Fernet</span>
                <div className="font-bold text-sm mt-2">Persistent Encrypted Storage</div>
                <p className="text-xs text-slate-500 mt-1">All templates and approved .docx sets are Fernet-encrypted inside PostgreSQL.</p>
              </div>
            </div>
          </section>

          <section id="workflow" className="mt-8 bg-white/95 rounded-3xl p-8 border shadow-sm">
            <h2 className="font-bold text-lg text-slate-900 mb-4">Streamlined QP Approval Workflow (Principal · HOD · Staff)</h2>
            <div className="grid md:grid-cols-4 gap-4 text-sm">
              <div className="p-4 rounded-2xl border">
                <div className="font-bold text-slate-900">1. HOD Setup</div>
                <p className="text-xs text-slate-500 mt-1">Uploads Blank QP Word Template (.docx), Checklist, Syllabus & Regulations; assigns papers to Staff.</p>
              </div>
              <div className="p-4 rounded-2xl border">
                <div className="font-bold text-slate-900">2. Staff Preparation</div>
                <p className="text-xs text-slate-500 mt-1">Downloads Blank Word Template (.docx), types Set 1 & Set 2 inside it, and submits directly to HOD.</p>
              </div>
              <div className="p-4 rounded-2xl border">
                <div className="font-bold text-slate-900">3. HOD Final Approval</div>
                <p className="text-xs text-slate-500 mt-1">Reviews Set 1 & Set 2, selects one set, approves & locks it, and downloads individual or bulk ZIP papers.</p>
              </div>
              <div className="p-4 rounded-2xl border">
                <div className="font-bold text-slate-900">4. Principal & Audit</div>
                <p className="text-xs text-slate-500 mt-1">Overview across 14 colleges & 11 departments with permanent audit logs and modification requests.</p>
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 relative">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-15 pointer-events-none"
          style={{ backgroundImage: "url('/images/ceg-campus.jpg')" }}
        />
        <div className="relative z-10 bg-white w-full max-w-md rounded-3xl shadow-xl overflow-hidden border">
          <div className="bg-slate-950 text-white p-6 text-center">
            <button onClick={() => setScreen("home")} className="text-xs text-slate-400 hover:text-white block text-left mb-3">
              ← Home
            </button>
            <div className="bg-white rounded-xl p-2.5 inline-block mb-3">
              <img src="/images/au-logo.png" alt="Anna University" className="h-10 w-auto object-contain" />
            </div>
            <h2 className="font-bold text-base">ANNA UNIVERSITY — ONLINE CELL</h2>
            <p className="text-xs text-slate-300 mt-0.5">QP Portal – Secure Question Paper Approval System</p>
          </div>

          <div className="p-6">
            {authError && <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">{authError}</div>}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleLogin(email, password);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">EMAIL ADDRESS</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="hod.aids@annauniv.edu"
                  className="w-full border rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">PASSWORD</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>
              <button className="w-full bg-slate-900 text-white py-3 rounded-xl font-semibold text-sm hover:bg-slate-800">
                Login to Account →
              </button>
            </form>

            <div className="mt-6 pt-4 border-t">
              <p className="text-xs text-center text-slate-500 mb-3">Quick Demo Access:</p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => handleLogin("thenmozhi@annauniv.edu", "1234")}
                  className="py-2 px-2 rounded-xl bg-blue-50 text-blue-700 text-xs font-semibold border border-blue-200"
                >
                  Demo Staff
                </button>
                <button
                  onClick={() => handleLogin("hod.aids@annauniv.edu", "1234")}
                  className="py-2 px-2 rounded-xl bg-purple-50 text-purple-700 text-xs font-semibold border border-purple-200"
                >
                  Demo HOD
                </button>
                <button
                  onClick={() => handleLogin("principal@annauniv.edu", "1234")}
                  className="py-2 px-2 rounded-xl bg-amber-50 text-amber-800 text-xs font-semibold border border-amber-200"
                >
                  Principal
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const hodNav = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "semester", label: "Semester Overview", icon: Calendar },
    { id: "subjects", label: "Subjects & Staff", icon: BookOpen },
    { id: "assign", label: "Assign Question Papers", icon: FilePlus2 },
    { id: "staff", label: "Manage Staff", icon: Users },
    { id: "reviews", label: "Pending Reviews", icon: Clock },
    { id: "downloads", label: "Download All Papers", icon: Download },
    { id: "modifications", label: "Modification Requests", icon: FileEdit },
    { id: "refdocs", label: "Reference Documents", icon: FolderOpen },
    { id: "audit", label: "Audit & History", icon: History },
    { id: "notifications", label: "Notifications", icon: Bell, badge: unreadCount },
    { id: "profile", label: "Profile", icon: UserCircle },
  ];

  const staffNav = [
    { id: "dashboard", label: "My QP Assignments", icon: LayoutDashboard },
    { id: "submissions", label: "Two-Set QP Submissions", icon: FileText },
    { id: "modifications", label: "Request Reupload", icon: FileEdit },
    { id: "refdocs", label: "HOD Reference Docs", icon: FolderOpen },
    { id: "audit", label: "Upload History & Audit", icon: History },
    { id: "notifications", label: "Notifications", icon: Bell, badge: unreadCount },
    { id: "profile", label: "Profile", icon: UserCircle },
  ];

  const principalNav = [
    { id: "dashboard", label: "College Overview", icon: LayoutDashboard },
    { id: "semester", label: "Semester Overview", icon: Calendar },
    { id: "downloads", label: "Download Papers", icon: Download },
    { id: "audit", label: "Audit & History", icon: History },
    { id: "notifications", label: "Notifications", icon: Bell, badge: unreadCount },
    { id: "profile", label: "Profile", icon: UserCircle },
  ];

  const navItems = user.role === "HOD" ? hodNav : user.role === "STAFF" ? staffNav : principalNav;

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="w-64 bg-slate-950 text-slate-200 flex flex-col justify-between shrink-0">
        <div>
          <div className="p-4 border-b border-slate-800">
            <div className="bg-white rounded-xl p-2 mb-2.5">
              <img src="/images/au-logo.png" alt="Anna University" className="h-8 w-auto mx-auto object-contain" />
            </div>
            <div className="flex items-center justify-between">
              <span className="font-bold text-white text-xs tracking-wide">QP PORTAL</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-900/70 text-emerald-200 font-semibold">
                POSTGRESQL
              </span>
            </div>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setSelectedTimelineQP(null);
                    setTab(item.id);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition ${
                    active ? "bg-white text-slate-900 font-semibold" : "text-slate-300 hover:bg-slate-900"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.badge > 0 && (
                    <span className="bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 flex items-center justify-between">
          <div className="truncate">
            <div className="text-xs font-semibold text-white truncate">{user.name}</div>
            <div className="text-[10px] text-slate-400 truncate">{user.role} · {user.dept_code}</div>
          </div>
          <button onClick={handleLogout} title="Logout" className="p-2 text-slate-400 hover:text-white">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      <main className="flex-1 p-8 overflow-y-auto">
        {toast && (
          <div className="fixed bottom-5 right-5 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg text-sm z-50">
            {toast}
          </div>
        )}

        {user.is_temp_password && (
          <div className="mb-6 bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-center justify-between">
            <span className="text-sm text-amber-900 font-medium">
              You are using a temporary password. Please change it to keep question papers secure.
            </span>
            <button onClick={() => setTab("profile")} className="bg-amber-600 text-white px-4 py-1.5 rounded-lg text-xs font-semibold">
              Change Password
            </button>
          </div>
        )}

        {selectedTimelineQP && (
          <div className="bg-white p-6 rounded-2xl border space-y-6">
            <button onClick={() => setSelectedTimelineQP(null)} className="text-xs font-semibold text-blue-600">
              ← Back to List
            </button>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold">{selectedTimelineQP.subject_code} — {selectedTimelineQP.subject_name}</h1>
                <p className="text-xs text-slate-500 mt-1">
                  {selectedTimelineQP.dept_code} · {selectedTimelineQP.year} · {selectedTimelineQP.semester} · {selectedTimelineQP.exam}
                </p>
              </div>
              <StatusBadge status={selectedTimelineQP.status} selectedSet={selectedTimelineQP.selected_set} />
            </div>

            {selectedTimelineQP.status === "APPROVED" && (
              <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl flex items-center gap-3 text-emerald-900 text-sm">
                <Lock className="w-5 h-5 text-emerald-700" />
                <div>
                  <strong>Locked:</strong> This question paper has been approved by HOD and is permanently locked in PostgreSQL.
                </div>
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-4">
              <div className="border p-4 rounded-2xl">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-bold">Set 1</span>
                  {selectedTimelineQP.selected_set === "SET 1" && <span className="text-xs bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">APPROVED</span>}
                </div>
                <p className="text-xs text-slate-500 mb-3">{selectedTimelineQP.set1_filename || "Not uploaded yet"}</p>
                {selectedTimelineQP.set1_filename && (
                  <button
                    onClick={() => downloadBlob(`/api/qps/${selectedTimelineQP.id}/download?set_choice=SET%201`, selectedTimelineQP.set1_filename)}
                    className="bg-slate-900 text-white px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Set 1
                  </button>
                )}
              </div>

              <div className="border p-4 rounded-2xl">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-bold">Set 2</span>
                  {selectedTimelineQP.selected_set === "SET 2" && <span className="text-xs bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">APPROVED</span>}
                </div>
                <p className="text-xs text-slate-500 mb-3">{selectedTimelineQP.set2_filename || "Not uploaded yet"}</p>
                {selectedTimelineQP.set2_filename && (
                  <button
                    onClick={() => downloadBlob(`/api/qps/${selectedTimelineQP.id}/download?set_choice=SET%202`, selectedTimelineQP.set2_filename)}
                    className="bg-slate-900 text-white px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Set 2
                  </button>
                )}
              </div>
            </div>

            <div>
              <h3 className="font-bold text-sm mb-3">WORKFLOW TIMELINE</h3>
              <div className="space-y-2.5">
                {(selectedTimelineQP.timeline || []).map((t, idx) => (
                  <div key={idx} className="flex items-center gap-2.5 text-sm">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{t.step}</span>
                    <span className="text-xs text-slate-400">({t.time})</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {!selectedTimelineQP && tab === "dashboard" && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl border flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold">
                  {user.role === "HOD" ? "HOD Dashboard" : user.role === "STAFF" ? "My Question Paper Assignments" : "College Overview (14 Colleges · 11 Departments)"}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Welcome, {user.name}! ({user.department})
                </p>
              </div>
              {user.role === "HOD" && (
                <div className="flex gap-3">
                  <button onClick={() => setTab("assign")} className="bg-slate-900 text-white px-4 py-2.5 rounded-xl text-sm font-semibold">
                    Assign Question Paper
                  </button>
                  <button
                    onClick={() => downloadBlob("/api/qps/download-all?mode=APPROVED", "AnnaUniv_Approved_QPs.zip")}
                    className="bg-emerald-600 text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" /> Download All Approved ({dashboard.summary.approved || 0})
                  </button>
                </div>
              )}
              {user.role === "PRINCIPAL" && (
                <button
                  onClick={() => downloadBlob("/api/qps/download-all?mode=APPROVED", "AnnaUniv_All_Approved_QPs.zip")}
                  className="bg-slate-900 text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2"
                >
                  <Download className="w-4 h-4" /> Download Approved Papers ({dashboard.summary.approved || 0})
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <StatCard label="PAPERS ASSIGNED" value={dashboard.summary.total || 0} />
              <StatCard label="NOT STARTED" value={dashboard.summary.not_started || 0} />
              <StatCard label="AWAITING HOD" value={dashboard.summary.awaiting_hod || 0} />
              <StatCard label="APPROVED" value={dashboard.summary.approved || 0} />
              <StatCard label="NEEDS ATTENTION" value={dashboard.summary.returned || 0} />
            </div>

            {user.role === "PRINCIPAL" && (
              <div className="grid md:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-2xl border">
                  <h2 className="font-bold text-lg mb-4">Paper Status Across All 11 Departments</h2>
                  <div className="space-y-3 text-xs">
                    {(dashboard.dept_stats || []).map((d) => (
                      <div key={d.code} className="flex items-center gap-3">
                        <span className="w-12 font-bold text-slate-800">{d.code}</span>
                        <div className="flex-1 h-3 rounded-full bg-slate-100 overflow-hidden flex">
                          <div className="bg-emerald-500" style={{ width: `${(d.approved / Math.max(d.total, 1)) * 100}%` }} />
                          <div className="bg-purple-500" style={{ width: `${(d.awaiting_hod / Math.max(d.total, 1)) * 100}%` }} />
                          <div className="bg-blue-500" style={{ width: `${(d.assigned / Math.max(d.total, 1)) * 100}%` }} />
                        </div>
                        <span className="w-16 text-right text-slate-500">{d.approved}/{d.total}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl border">
                  <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-blue-700" /> 14 Constituent Colleges Covered
                  </h2>
                  <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-700 max-h-72 overflow-y-auto">
                    {(dashboard.colleges || []).map((c) => (
                      <div key={c} className="px-3 py-1.5 rounded-lg bg-slate-50 border font-medium">
                        {c}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {user.role === "STAFF" && (
              <div className="bg-blue-50 border border-blue-200 p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm text-blue-950">
                  <strong>Mandatory Template Rule:</strong> Download the HOD's Blank QP Word Template (.docx), type Set 1 & Set 2 inside that exact file, and upload both .docx files.
                </div>
                <button
                  onClick={() => downloadBlob("/api/reference-docs/qp_template/download", "Anna_Univ_Blank_QP_Template.docx")}
                  className="bg-blue-700 text-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Download Blank Word Template (.docx)
                </button>
              </div>
            )}

            <div className="bg-white rounded-2xl border p-6">
              <h2 className="font-bold text-lg mb-4">Question Papers ({dashboard.papers.length})</h2>
              <div className="divide-y">
                {dashboard.papers.map((p) => (
                  <div key={p.id} className="py-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="font-bold text-slate-900">
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-100 mr-2">{p.dept_code}</span>
                        {p.subject_code} — {p.subject_name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {p.year} · {p.semester} · {p.exam} · Staff: {p.staff_name} · Due: {p.deadline}
                      </div>
                      {p.hod_remarks && <div className="text-xs text-rose-600 mt-1">HOD Note: {p.hod_remarks}</div>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={p.status} selectedSet={p.selected_set} />

                      <button
                        onClick={() => setSelectedTimelineQP(p)}
                        className="border px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 hover:bg-slate-50"
                      >
                        <Eye className="w-3.5 h-3.5" /> View Timeline
                      </button>

                      {user.role === "STAFF" && p.status !== "APPROVED" && (
                        <StaffUploadModal qp={p} apiFetch={apiFetch} onSuccess={loadAll} notify={notify} />
                      )}

                      {user.role === "HOD" && p.status === "SUBMITTED_TO_HOD" && (
                        <HODReviewModal qp={p} apiFetch={apiFetch} downloadBlob={downloadBlob} onSuccess={loadAll} notify={notify} />
                      )}

                      {(user.role === "HOD" || user.role === "PRINCIPAL") && (p.set1_filename || p.status === "APPROVED") && (
                        <button
                          onClick={() => downloadBlob(`/api/qps/${p.id}/download`, `${p.subject_code}_${p.exam}.docx`)}
                          className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 hover:bg-emerald-700"
                        >
                          <Download className="w-3.5 h-3.5" /> Download QP
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {!selectedTimelineQP && tab === "refdocs" && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl border">
              <h1 className="text-2xl font-bold">
                {user.role === "HOD" ? "HOD Reference Documents & Blank Word Template" : "HOD Reference Documents (Download Only)"}
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Stored permanently inside PostgreSQL with Fernet encryption. Only the HOD can upload or replace files.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              {refDocs.map((doc) => (
                <div key={doc.doc_type} className="bg-white p-6 rounded-2xl border flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-base">{doc.label}</span>
                      <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${doc.uploaded ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                        {doc.uploaded ? "Uploaded" : "Not Uploaded"}
                      </span>
                    </div>
                    {doc.uploaded ? (
                      <p className="text-xs text-slate-600">File: <strong>{doc.filename}</strong> ({doc.uploaded_at})</p>
                    ) : (
                      <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-lg mt-2">Not uploaded yet by HOD.</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    {doc.uploaded && (
                      <button
                        onClick={() => downloadBlob(`/api/reference-docs/${doc.doc_type}/download`, doc.filename)}
                        className="w-full bg-slate-900 text-white py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" /> Download {doc.doc_type === "qp_template" ? "Blank Word Template" : "File"}
                      </button>
                    )}

                    {user.role === "HOD" && (
                      <label className="w-full cursor-pointer bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5">
                        <Upload className="w-3.5 h-3.5" /> {doc.uploaded ? "Replace File" : "Upload File"}
                        <input
                          type="file"
                          accept={doc.doc_type === "qp_template" ? ".docx" : "*"}
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const fd = new FormData();
                            fd.append("file", file);
                            try {
                              await apiFetch(`/api/reference-docs/${doc.doc_type}`, { method: "POST", body: fd });
                              notify(`${doc.label} saved to PostgreSQL`);
                              loadAll();
                            } catch (err) {
                              notify(err.message);
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!selectedTimelineQP && tab === "downloads" && <DownloadAllView dashboard={dashboard} downloadBlob={downloadBlob} />}
        {!selectedTimelineQP && tab === "assign" && user.role === "HOD" && <AssignQPView staffList={staffList} apiFetch={apiFetch} onSuccess={loadAll} notify={notify} />}
        {!selectedTimelineQP && tab === "staff" && user.role === "HOD" && <ManageStaffView staffList={staffList} apiFetch={apiFetch} onSuccess={loadAll} notify={notify} />}
        {!selectedTimelineQP && tab === "subjects" && <SubjectsView subjects={subjects} staffList={staffList} isHod={user.role === "HOD"} apiFetch={apiFetch} onSuccess={loadAll} notify={notify} />}

        {!selectedTimelineQP && tab === "reviews" && user.role === "HOD" && (
          <div className="bg-white p-6 rounded-2xl border space-y-4">
            <h1 className="text-2xl font-bold">Staff Submitted Question Papers</h1>
            {dashboard.papers.filter((p) => p.status === "SUBMITTED_TO_HOD").map((p) => (
              <div key={p.id} className="p-4 border rounded-xl flex items-center justify-between">
                <div>
                  <div className="font-bold">{p.subject_code} — {p.subject_name}</div>
                  <div className="text-xs text-slate-500">Staff: {p.staff_name} · {p.exam}</div>
                </div>
                <HODReviewModal qp={p} apiFetch={apiFetch} downloadBlob={downloadBlob} onSuccess={loadAll} notify={notify} />
              </div>
            ))}
          </div>
        )}

        {!selectedTimelineQP && tab === "submissions" && user.role === "STAFF" && (
          <div className="bg-white p-6 rounded-2xl border space-y-4">
            <h1 className="text-2xl font-bold">Two-Set Question Paper Submissions</h1>
            {dashboard.papers.map((p) => (
              <div key={p.id} className="p-4 border rounded-xl flex items-center justify-between">
                <div>
                  <div className="font-bold">{p.subject_code} — {p.subject_name}</div>
                  <div className="text-xs text-slate-500">Set 1: {p.set1_filename || "Pending"} · Set 2: {p.set2_filename || "Pending"}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={p.status} selectedSet={p.selected_set} />
                  <button onClick={() => setSelectedTimelineQP(p)} className="border px-3 py-1.5 rounded-lg text-xs font-semibold">View →</button>
                  {p.status !== "APPROVED" && <StaffUploadModal qp={p} apiFetch={apiFetch} onSuccess={loadAll} notify={notify} />}
                </div>
              </div>
            ))}
          </div>
        )}

        {!selectedTimelineQP && tab === "semester" && (
          <div className="bg-white p-6 rounded-2xl border">
            <h1 className="text-2xl font-bold mb-4">Semester Overview</h1>
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b text-xs text-slate-500">
                  <th className="py-2">DEPT</th>
                  <th className="py-2">SUBJECT</th>
                  <th className="py-2">YEAR / SEM</th>
                  <th className="py-2">STAFF</th>
                  <th className="py-2">STATUS</th>
                  <th className="py-2">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {dashboard.papers.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 font-bold">{p.dept_code}</td>
                    <td className="py-3 font-semibold">{p.subject_code} — {p.subject_name}</td>
                    <td className="py-3">{p.year} · {p.semester}</td>
                    <td className="py-3">{p.staff_name}</td>
                    <td className="py-3"><StatusBadge status={p.status} selectedSet={p.selected_set} /></td>
                    <td className="py-3 flex gap-2">
                      <button onClick={() => setSelectedTimelineQP(p)} className="text-xs underline font-semibold">View</button>
                      {(user.role === "HOD" || user.role === "PRINCIPAL") && p.status === "APPROVED" && (
                        <button onClick={() => downloadBlob(`/api/qps/${p.id}/download`, `${p.subject_code}_Approved.docx`)} className="text-emerald-700 font-semibold text-xs underline">
                          Download
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!selectedTimelineQP && tab === "modifications" && <ModificationView user={user} papers={dashboard.papers} modReqs={modReqs} apiFetch={apiFetch} onSuccess={loadAll} notify={notify} />}

        {!selectedTimelineQP && tab === "notifications" && (
          <div className="bg-white p-6 rounded-2xl border space-y-4">
            <div className="flex justify-between items-center">
              <h1 className="text-2xl font-bold">Notifications</h1>
              <button onClick={async () => { await apiFetch("/api/notifications/read-all", { method: "POST" }); loadAll(); }} className="text-xs font-semibold text-blue-600">
                Mark all as read
              </button>
            </div>
            <div className="divide-y">
              {notifications.map((n) => (
                <div key={n.id} className="py-3 flex justify-between text-sm">
                  <div><strong>{n.title}</strong> — <span className="text-slate-600">{n.message}</span></div>
                  <span className="text-xs text-slate-400">{n.time}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {!selectedTimelineQP && tab === "audit" && (
          <div className="bg-white p-6 rounded-2xl border">
            <h1 className="text-2xl font-bold mb-4">Audit & History</h1>
            <div className="divide-y text-sm">
              {auditLogs.map((l) => (
                <div key={l.id} className="py-3 flex justify-between">
                  <div>
                    <strong>{l.action}</strong> — <span className="text-slate-600">{l.details}</span>
                    <div className="text-xs text-slate-400">{l.actor_name} ({l.actor_role})</div>
                  </div>
                  <div className="text-xs text-slate-500">{l.timestamp}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!selectedTimelineQP && tab === "profile" && <ProfileView user={user} apiFetch={apiFetch} notify={notify} />}
      </main>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="bg-white p-5 rounded-2xl border">
      <div className="text-[11px] font-bold text-slate-400">{label}</div>
      <div className="text-3xl font-extrabold text-slate-900 mt-1">{value}</div>
    </div>
  );
}

function StatusBadge({ status, selectedSet }) {
  const styles = {
    ASSIGNED: "bg-blue-50 text-blue-700",
    SUBMITTED_TO_HOD: "bg-purple-50 text-purple-700",
    APPROVED: "bg-emerald-50 text-emerald-700",
    RETURNED: "bg-rose-50 text-rose-700",
  };
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${styles[status] || "bg-slate-100"}`}>
      {status === "APPROVED" ? `APPROVED (${selectedSet})` : status.replaceAll("_", " ")}
    </span>
  );
}

function StaffUploadModal({ qp, apiFetch, onSuccess, notify }) {
  const [open, setOpen] = useState(false);
  const [set1, setSet1] = useState(null);
  const [set2, setSet2] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!set1 || !set2) return;
    const fd = new FormData();
    fd.append("set1", set1);
    fd.append("set2", set2);
    try {
      await apiFetch(`/api/qps/${qp.id}/upload-sets`, { method: "POST", body: fd });
      notify("Set 1 & Set 2 saved to PostgreSQL & sent directly to HOD!");
      setOpen(false);
      onSuccess();
    } catch (err) {
      notify(err.message);
    }
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold">
        Start & Upload Sets (.docx)
      </button>
      {open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={submit} className="bg-white max-w-md w-full rounded-2xl p-6 space-y-4">
            <h3 className="font-bold text-lg">Upload Set 1 & Set 2 ({qp.subject_code})</h3>
            <p className="text-xs text-slate-600 bg-amber-50 p-3 rounded-lg border border-amber-200">
              Only Word (.docx) files created from the HOD's Blank QP Template are accepted.
            </p>
            <div>
              <label className="block text-xs font-bold mb-1">SET 1 (.docx) *</label>
              <input type="file" accept=".docx" required onChange={(e) => setSet1(e.target.files[0])} className="text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">SET 2 (.docx) *</label>
              <input type="file" accept=".docx" required onChange={(e) => setSet2(e.target.files[0])} className="text-xs" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 text-xs font-semibold border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg">Submit to HOD</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

function HODReviewModal({ qp, apiFetch, downloadBlob, onSuccess, notify }) {
  const [open, setOpen] = useState(false);
  const [selectedSet, setSelectedSet] = useState("SET 1");
  const [remarks, setRemarks] = useState("");

  const review = async (action) => {
    try {
      await apiFetch(`/api/qps/${qp.id}/hod-review`, {
        method: "POST",
        body: JSON.stringify({ action, selected_set: selectedSet, remarks }),
      });
      notify(action === "APPROVE" ? "Paper approved & locked in PostgreSQL!" : "Returned to staff");
      setOpen(false);
      onSuccess();
    } catch (err) {
      notify(err.message);
    }
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className="bg-slate-900 text-white px-3 py-1.5 rounded-lg text-xs font-semibold">
        Review & Approve
      </button>
      {open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white max-w-lg w-full rounded-2xl p-6 space-y-4">
            <h3 className="font-bold text-lg">HOD Final Review — {qp.subject_code}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="border p-3 rounded-xl">
                <div className="font-bold text-sm">Set 1</div>
                <button
                  onClick={() => downloadBlob(`/api/qps/${qp.id}/download?set_choice=SET%201`, `${qp.subject_code}_Set1.docx`)}
                  className="mt-2 text-xs text-blue-600 font-semibold flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Download Set 1
                </button>
              </div>
              <div className="border p-3 rounded-xl">
                <div className="font-bold text-sm">Set 2</div>
                <button
                  onClick={() => downloadBlob(`/api/qps/${qp.id}/download?set_choice=SET%202`, `${qp.subject_code}_Set2.docx`)}
                  className="mt-2 text-xs text-blue-600 font-semibold flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Download Set 2
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">SELECT SET TO APPROVE & LOCK</label>
              <select value={selectedSet} onChange={(e) => setSelectedSet(e.target.value)} className="w-full border rounded-lg p-2 text-sm">
                <option value="SET 1">SET 1</option>
                <option value="SET 2">SET 2</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">REMARKS (OPTIONAL)</label>
              <input value={remarks} onChange={(e) => setRemarks(e.target.value)} className="w-full border rounded-lg p-2 text-sm" placeholder="Remarks if returning..." />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setOpen(false)} className="px-3 py-2 text-xs border rounded-lg">Close</button>
              <button onClick={() => review("RETURN")} className="px-3 py-2 text-xs bg-rose-600 text-white rounded-lg font-semibold">Return for Correction</button>
              <button onClick={() => review("APPROVE")} className="px-4 py-2 text-xs bg-emerald-600 text-white rounded-lg font-semibold">Approve & Lock</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function DownloadAllView({ dashboard, downloadBlob }) {
  const [mode, setMode] = useState("APPROVED");
  const [year, setYear] = useState("ALL");
  const [exam, setExam] = useState("ALL");

  const filtered = dashboard.papers.filter((p) => {
    if (mode === "APPROVED" && p.status !== "APPROVED") return false;
    if (mode !== "APPROVED" && !p.set1_filename) return false;
    if (year !== "ALL" && p.year !== year) return false;
    if (exam !== "ALL" && p.exam !== exam) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border space-y-4">
        <h1 className="text-2xl font-bold">Download All Question Papers</h1>
        <p className="text-sm text-slate-500">
          Download any particular approved question paper individually or export all approved papers in one ZIP organized into Dept / Year / Exam folders with index.csv.
        </p>
        <div className="flex flex-wrap gap-3">
          <button onClick={() => setMode("APPROVED")} className={`px-4 py-2 rounded-xl text-xs font-semibold border ${mode === "APPROVED" ? "bg-slate-900 text-white" : "bg-white"}`}>
            Approved Final Papers
          </button>
          <button onClick={() => setMode("ALL_UPLOADED")} className={`px-4 py-2 rounded-xl text-xs font-semibold border ${mode === "ALL_UPLOADED" ? "bg-slate-900 text-white" : "bg-white"}`}>
            All Uploaded Sets (Set 1 & Set 2)
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <select value={year} onChange={(e) => setYear(e.target.value)} className="border rounded-xl p-2.5 text-sm">
            <option value="ALL">All Years</option>
            <option value="I Year">I Year</option>
            <option value="II Year">II Year</option>
            <option value="III Year">III Year</option>
            <option value="IV Year">IV Year</option>
          </select>
          <select value={exam} onChange={(e) => setExam(e.target.value)} className="border rounded-xl p-2.5 text-sm">
            <option value="ALL">All Exams</option>
            <option value="CAT 1">CAT 1</option>
            <option value="CAT 2">CAT 2</option>
            <option value="Semester Exam">Semester Exam</option>
          </select>
          <button
            onClick={() => downloadBlob(`/api/qps/download-all?mode=${mode}&year=${encodeURIComponent(year)}&exam=${encodeURIComponent(exam)}`, `AnnaUniv_${mode}_QPs.zip`)}
            className="bg-slate-900 text-white rounded-xl px-4 py-2.5 text-sm font-semibold flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" /> Download All ({filtered.length} files)
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border p-6">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b text-xs text-slate-500">
              <th className="py-2">DEPT</th>
              <th className="py-2">SUBJECT</th>
              <th className="py-2">CLASS</th>
              <th className="py-2">STAFF</th>
              <th className="py-2">STATUS</th>
              <th className="py-2">DOWNLOAD PARTICULAR QP</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((p) => (
              <tr key={p.id}>
                <td className="py-3 font-bold">{p.dept_code}</td>
                <td className="py-3 font-semibold">{p.subject_code} — {p.subject_name}</td>
                <td className="py-3">{p.year} · {p.semester}</td>
                <td className="py-3">{p.staff_name}</td>
                <td className="py-3"><StatusBadge status={p.status} selectedSet={p.selected_set} /></td>
                <td className="py-3">
                  <button
                    onClick={() => downloadBlob(`/api/qps/${p.id}/download`, `${p.subject_code}_${p.exam}.docx`)}
                    className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> Download {p.selected_set || "QP"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AssignQPView({ staffList, apiFetch, onSuccess, notify }) {
  const [form, setForm] = useState({
    subject_code: "",
    subject_name: "",
    regulation: "R2023",
    year: "III Year",
    semester: "Semester 5",
    exam: "CAT 1",
    academic_year: "2026-27",
    deadline: "15/11/2026, 05:00 PM",
    staff_id: "",
    instructions: "Follow R2023 QP pattern inside HOD Blank Word Template (.docx).",
  });

  const submit = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/qps/assign", {
        method: "POST",
        body: JSON.stringify({ ...form, staff_id: Number(form.staff_id) }),
      });
      notify("Question paper assigned & staff notified!");
      onSuccess();
    } catch (err) {
      notify(err.message);
    }
  };

  return (
    <form onSubmit={submit} className="bg-white p-6 rounded-2xl border space-y-4 max-w-3xl">
      <h1 className="text-2xl font-bold">Assign Question Papers</h1>
      <div className="grid md:grid-cols-2 gap-4">
        <input required placeholder="Subject Code (e.g. AD3562)" value={form.subject_code} onChange={(e) => setForm({ ...form, subject_code: e.target.value })} className="border rounded-xl p-2.5 text-sm" />
        <input required placeholder="Subject Name (e.g. Machine Learning)" value={form.subject_name} onChange={(e) => setForm({ ...form, subject_name: e.target.value })} className="border rounded-xl p-2.5 text-sm" />
        <select value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} className="border rounded-xl p-2.5 text-sm">
          <option>I Year</option><option>II Year</option><option>III Year</option><option>IV Year</option>
        </select>
        <input required placeholder="Semester (e.g. Semester 5)" value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} className="border rounded-xl p-2.5 text-sm" />
        <select value={form.exam} onChange={(e) => setForm({ ...form, exam: e.target.value })} className="border rounded-xl p-2.5 text-sm">
          <option>CAT 1</option><option>CAT 2</option><option>Semester Exam</option>
        </select>
        <input required placeholder="Deadline" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} className="border rounded-xl p-2.5 text-sm" />
        <select required value={form.staff_id} onChange={(e) => setForm({ ...form, staff_id: e.target.value })} className="border rounded-xl p-2.5 text-sm md:col-span-2">
          <option value="">— Select Staff Member —</option>
          {staffList.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.email})</option>)}
        </select>
      </div>
      <textarea value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} className="w-full border rounded-xl p-2.5 text-sm" rows="2" />
      <button className="bg-slate-900 text-white px-5 py-2.5 rounded-xl text-sm font-semibold">Assign & Notify Staff</button>
    </form>
  );
}

function ManageStaffView({ staffList, apiFetch, onSuccess, notify }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [designation, setDesignation] = useState("Assistant Professor (O.G)");

  const add = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/staff", { method: "POST", body: JSON.stringify({ name, email, designation }) });
      notify("Staff added to PostgreSQL (default password: 1234)");
      setName("");
      setEmail("");
      onSuccess();
    } catch (err) {
      notify(err.message);
    }
  };

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="bg-white p-6 rounded-2xl border">
        <h2 className="font-bold text-lg mb-4">Department Teaching Staff ({staffList.length})</h2>
        <div className="divide-y">
          {staffList.map((s) => (
            <div key={s.id} className="py-3">
              <div className="font-semibold text-sm">{s.name}</div>
              <div className="text-xs text-slate-500">{s.email} · {s.designation}</div>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={add} className="bg-white p-6 rounded-2xl border space-y-4">
        <h2 className="font-bold text-lg">Add Staff</h2>
        <p className="text-xs text-slate-500">Default password is 1234 (staff sets their own password on first login).</p>
        <input required placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} className="w-full border rounded-xl p-2.5 text-sm" />
        <input required type="email" placeholder="name@annauniv.edu" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border rounded-xl p-2.5 text-sm" />
        <input required placeholder="Designation" value={designation} onChange={(e) => setDesignation(e.target.value)} className="w-full border rounded-xl p-2.5 text-sm" />
        <button className="bg-slate-900 text-white px-5 py-2.5 rounded-xl text-sm font-semibold">Add Staff</button>
      </form>
    </div>
  );
}

function SubjectsView({ subjects, staffList, isHod, apiFetch, onSuccess, notify }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [year, setYear] = useState("III Year");
  const [sem, setSem] = useState("Semester 5");
  const [staffId, setStaffId] = useState("");

  const add = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/subjects", {
        method: "POST",
        body: JSON.stringify({ year, semester: sem, subject_code: code, subject_name: name, staff_id: staffId ? Number(staffId) : null }),
      });
      notify("Subject mapped!");
      setCode("");
      setName("");
      onSuccess();
    } catch (err) {
      notify(err.message);
    }
  };

  return (
    <div className="space-y-6">
      {isHod && (
        <form onSubmit={add} className="bg-white p-6 rounded-2xl border grid md:grid-cols-5 gap-3">
          <input required placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} className="border rounded-xl p-2 text-sm" />
          <input required placeholder="Subject Name" value={name} onChange={(e) => setName(e.target.value)} className="border rounded-xl p-2 text-sm" />
          <select value={year} onChange={(e) => setYear(e.target.value)} className="border rounded-xl p-2 text-sm">
            <option>I Year</option><option>II Year</option><option>III Year</option><option>IV Year</option>
          </select>
          <select value={staffId} onChange={(e) => setStaffId(e.target.value)} className="border rounded-xl p-2 text-sm">
            <option value="">Assign Staff</option>
            {staffList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button className="bg-slate-900 text-white rounded-xl text-sm font-semibold">Map Subject</button>
        </form>
      )}
      <div className="bg-white p-6 rounded-2xl border">
        <h2 className="font-bold text-lg mb-4">Subjects & Handling Staff</h2>
        <div className="divide-y">
          {subjects.map((s) => (
            <div key={s.id} className="py-3 flex justify-between text-sm">
              <div><strong>{s.subject_code}</strong> — {s.subject_name} ({s.year} · {s.semester})</div>
              <div className="text-slate-600">{s.staff_name}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ModificationView({ user, papers, modReqs, apiFetch, onSuccess, notify }) {
  const [qpId, setQpId] = useState("");
  const [reason, setReason] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/modification-requests", { method: "POST", body: JSON.stringify({ qp_id: Number(qpId), reason }) });
      notify("Modification request sent to HOD");
      setReason("");
      onSuccess();
    } catch (err) {
      notify(err.message);
    }
  };

  return (
    <div className="space-y-6">
      {user.role === "STAFF" && (
        <form onSubmit={submit} className="bg-white p-6 rounded-2xl border space-y-3 max-w-xl">
          <h2 className="font-bold text-lg">Request Reupload / Unlock from HOD</h2>
          <select required value={qpId} onChange={(e) => setQpId(e.target.value)} className="w-full border rounded-xl p-2.5 text-sm">
            <option value="">Select Approved Paper</option>
            {papers.filter((p) => p.status === "APPROVED").map((p) => (
              <option key={p.id} value={p.id}>{p.subject_code} — {p.subject_name}</option>
            ))}
          </select>
          <textarea required placeholder="Reason for modification" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full border rounded-xl p-2.5 text-sm" />
          <button className="bg-slate-900 text-white px-4 py-2 rounded-xl text-sm font-semibold">Send Request</button>
        </form>
      )}
      <div className="bg-white p-6 rounded-2xl border">
        <h2 className="font-bold text-lg mb-4">Modification Requests</h2>
        {modReqs.map((m) => (
          <div key={m.id} className="py-3 border-b flex justify-between items-center text-sm">
            <div><strong>{m.subject_code}</strong> ({m.staff_name}) — {m.reason}</div>
            {user.role === "HOD" && m.status === "PENDING" ? (
              <button
                onClick={async () => {
                  await apiFetch(`/api/modification-requests/${m.id}/unlock`, { method: "POST" });
                  notify("Paper unlocked for staff reupload");
                  onSuccess();
                }}
                className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold"
              >
                Unlock & Return to Staff
              </button>
            ) : (
              <span className="text-xs font-bold">{m.status}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ProfileView({ user, apiFetch, notify }) {
  const [cur, setCur] = useState("");
  const [nw, setNw] = useState("");

  const changePw = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/auth/change-password", { method: "POST", body: JSON.stringify({ current_password: cur, new_password: nw }) });
      notify("Password updated!");
      setCur("");
      setNw("");
    } catch (err) {
      notify(err.message);
    }
  };

  return (
    <div className="bg-white p-6 rounded-2xl border max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">User Profile Management</h1>
        <p className="text-sm text-slate-600 mt-2">{user.name} · {user.email} · <strong>{user.role}</strong></p>
      </div>
      <form onSubmit={changePw} className="space-y-3">
        <h2 className="font-bold text-base">Change Password</h2>
        <input required type="password" placeholder="Current Password" value={cur} onChange={(e) => setCur(e.target.value)} className="w-full border rounded-xl p-2.5 text-sm" />
        <input required type="password" placeholder="New Password" value={nw} onChange={(e) => setNw(e.target.value)} className="w-full border rounded-xl p-2.5 text-sm" />
        <button className="bg-slate-900 text-white px-5 py-2.5 rounded-xl text-sm font-semibold">Update Password</button>
      </form>
    </div>
  );
}
