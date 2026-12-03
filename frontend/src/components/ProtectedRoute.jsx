import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shell } from '../layouts/Shell';

export const home = (user) => (user?.role === 'HOD' ? '/hod/dashboard' : '/staff/dashboard');

export const Protected = ({ role, children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex h-screen items-center justify-center"><div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={home(user)} replace />;
  return <Shell>{children}</Shell>;
};
