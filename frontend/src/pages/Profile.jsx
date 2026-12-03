import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { btnPrimary, Card, errMsg, inputCls, Msg, PageTitle } from '../components/ui';

export default function Profile() {
  const { user, token, login } = useAuth();
  const [prof, setProf] = useState({
    name: user.name || '',
    department: user.department || '',
    designation: user.designation || '',
    college: user.college || '',
  });
  const [pErr, setPErr] = useState('');
  const [pOk, setPOk] = useState('');

  const [f, setF] = useState({ old_password: '', new_password: '' });
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  const saveProfile = async (e) => {
    e.preventDefault();
    setPErr('');
    setPOk('');
    try {
      const { data } = await api.put('/auth/profile', prof);
      login(data, token);
      setPOk('Profile details updated.');
    } catch (x) {
      setPErr(errMsg(x));
    }
  };

  const go = async (e) => {
    e.preventDefault();
    setErr('');
    setOk('');
    try {
      const { data } = await api.post('/auth/change-password', f);
      login(data.user, data.access_token);
      setOk('Password updated.');
      setF({ old_password: '', new_password: '' });
    } catch (x) {
      setErr(errMsg(x));
    }
  };

  return (
    <>
      <PageTitle title="Profile" sub="Update your name, department details, and password" />
      <div className="grid md:grid-cols-2 gap-6">
        <Card className="p-6">
          <form onSubmit={saveProfile} className="space-y-3">
            <h2 className="font-black text-sm uppercase text-gray-600">Account Details</h2>
            <Msg error={pErr} ok={pOk} />
            <div>
              <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">Full Name</label>
              <input
                className={inputCls}
                value={prof.name}
                onChange={(e) => setProf({ ...prof, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">Email (Read-only)</label>
              <input className={`${inputCls} bg-gray-100 text-gray-500`} value={user.email} disabled />
            </div>
            <div>
              <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">Role</label>
              <input className={`${inputCls} bg-gray-100 text-gray-500`} value={user.role} disabled />
            </div>
            <div>
              <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">Designation</label>
              <input
                className={inputCls}
                value={prof.designation}
                onChange={(e) => setProf({ ...prof, designation: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">Department</label>
              <input
                className={inputCls}
                value={prof.department}
                onChange={(e) => setProf({ ...prof, department: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-[11px] font-black uppercase text-gray-500 mb-1">College</label>
              <input
                className={`${inputCls} ${user.role === 'HOD' ? 'bg-gray-100 text-gray-500' : ''}`}
                value={prof.college}
                onChange={(e) => setProf({ ...prof, college: e.target.value })}
                disabled={user.role === 'HOD'}
              />
            </div>
            <button className={btnPrimary}>Save Profile</button>
          </form>
        </Card>

        <Card className="p-6 h-fit">
          <form onSubmit={go} className="space-y-3">
            <h2 className="font-black text-sm uppercase text-gray-600">Change password</h2>
            <Msg error={err} ok={ok} />
            <input
              className={inputCls}
              type="password"
              placeholder="Current password"
              value={f.old_password}
              onChange={(e) => setF({ ...f, old_password: e.target.value })}
              required
            />
            <input
              className={inputCls}
              type="password"
              placeholder="New password"
              value={f.new_password}
              onChange={(e) => setF({ ...f, new_password: e.target.value })}
              required
            />
            <button className={btnPrimary}>Update Password</button>
          </form>
        </Card>
      </div>
    </>
  );
}
