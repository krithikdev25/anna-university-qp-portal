import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { home, Protected } from './components/ProtectedRoute';
import Login from './pages/Login';
import Accept from './pages/Accept';
import Notifications, { History } from './pages/Notifications';
import Profile from './pages/Profile';
import Dashboard from './pages/hod/Dashboard';
import Papers from './pages/hod/Papers';
import NewAssignment from './pages/hod/NewAssignment';
import PaperDetail from './pages/hod/PaperDetail';
import Subjects from './pages/hod/Subjects';
import Staff from './pages/hod/Staff';
import Template from './pages/hod/Template';
import MyPapers from './pages/staff/MyPapers';
import Work from './pages/staff/Work';
import StaffDashboard from './pages/staff/Dashboard';
import MyRequests from './pages/staff/Requests';
import StaffDocs from './pages/staff/Docs';
import Requests from './pages/hod/Requests';
import Docs from './pages/hod/Docs';
import Reports from './pages/hod/Reports';

const Root = () => { const { user, loading } = useAuth(); return loading ? null : <Navigate to={user ? home(user) : '/login'} replace />; };
const H = ({ children }) => <Protected role="HOD">{children}</Protected>;
const S = ({ children }) => <Protected role="STAFF">{children}</Protected>;
const Any = ({ children }) => <Protected>{children}</Protected>;

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Root />} />
          <Route path="/login" element={<Login />} />
          <Route path="/accept/:token" element={<Accept />} />
          <Route path="/hod/dashboard" element={<H><Dashboard /></H>} />
          <Route path="/hod/papers" element={<H><Papers /></H>} />
          <Route path="/hod/papers/:id" element={<H><PaperDetail /></H>} />
          <Route path="/hod/new" element={<H><NewAssignment /></H>} />
          <Route path="/hod/subjects" element={<H><Subjects /></H>} />
          <Route path="/hod/staff" element={<H><Staff /></H>} />
          <Route path="/hod/template" element={<H><Template /></H>} />
          <Route path="/hod/requests" element={<H><Requests /></H>} />
          <Route path="/hod/docs" element={<H><Docs /></H>} />
          <Route path="/hod/reports" element={<H><Reports /></H>} />
          <Route path="/staff/dashboard" element={<S><StaffDashboard /></S>} />
          <Route path="/staff/requests" element={<S><MyRequests /></S>} />
          <Route path="/staff/docs" element={<S><StaffDocs /></S>} />
          <Route path="/staff/papers" element={<S><MyPapers /></S>} />
          <Route path="/staff/papers/:id" element={<S><Work /></S>} />
          <Route path="/notifications" element={<Any><Notifications /></Any>} />
          <Route path="/history" element={<Any><History /></Any>} />
          <Route path="/profile" element={<Any><Profile /></Any>} />
          <Route path="*" element={<Root />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
