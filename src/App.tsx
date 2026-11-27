import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from '@/context/AppContext';
import AppLayout from '@/components/layout/AppLayout';
import { FullPageLoader } from '@/components/ui/common';
import { LoginPage, SignupPage, ResetPasswordPage } from '@/pages/Auth';
import Dashboard from '@/pages/Dashboard';
import Projects from '@/pages/Projects';
import ProjectDetail from '@/pages/ProjectDetail';
import MyTasks from '@/pages/MyTasks';
import Notifications from '@/pages/Notifications';
import Team from '@/pages/Team';
import AiAssistant from '@/pages/AiAssistant';
import SearchPage from '@/pages/SearchPage';
import Settings from '@/pages/Settings';

function Protected({ children }: { children: React.ReactNode }) {
  const { session, loading } = useApp();
  const location = useLocation();
  if (loading) return <FullPageLoader />;
  if (!session) return <Navigate to="/login" state={{ from: location }} replace />;
  return <>{children}</>;
}

function PublicOnly({ children }: { children: React.ReactNode }) {
  const { session, loading } = useApp();
  if (loading) return <FullPageLoader />;
  if (session) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function ThemeInit() {
  const { theme } = useApp();
  useEffect(() => {
    if (theme === 'system') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.classList.toggle('dark', prefersDark);
    } else {
      document.documentElement.classList.toggle('dark', theme === 'dark');
    }
  }, [theme]);
  return null;
}

function PublicLayout() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
      <Route path="/signup" element={<PublicOnly><SignupPage /></PublicOnly>} />
      <Route path="/reset-password" element={<PublicOnly><ResetPasswordPage /></PublicOnly>} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

function Shell() {
  const { session } = useApp();
  if (!session) return <PublicLayout />;
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
        <Route path="/projects" element={<Protected><Projects /></Protected>} />
        <Route path="/projects/:id" element={<Protected><ProjectDetail /></Protected>} />
        <Route path="/my-tasks" element={<Protected><MyTasks /></Protected>} />
        <Route path="/notifications" element={<Protected><Notifications /></Protected>} />
        <Route path="/team" element={<Protected><Team /></Protected>} />
        <Route path="/ai" element={<Protected><AiAssistant /></Protected>} />
        <Route path="/search" element={<Protected><SearchPage /></Protected>} />
        <Route path="/settings" element={<Protected><Settings /></Protected>} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <AppProvider>
      <ThemeInit />
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </AppProvider>
  );
}
