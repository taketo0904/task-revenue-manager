import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import AppLayout from './components/layout/AppLayout';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import DashboardPage from './pages/DashboardPage';
import ProjectsPage from './pages/ProjectsPage';
import ProjectDetailPage from './pages/ProjectDetailPage';
import ProjectBoardPage from './pages/ProjectBoardPage';
import ProjectRevenuePage from './pages/ProjectRevenuePage';
import ProjectMeetingsPage from './pages/ProjectMeetingsPage';
import ProjectEstimatesPage from './pages/ProjectEstimatesPage';
import ProjectInvoicesPage from './pages/ProjectInvoicesPage';
import ProjectSettingsPage from './pages/ProjectSettingsPage';

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex items-center justify-center h-screen">読み込み中...</div>;
  if (!user) return <Navigate to="/login" />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/" element={<AuthGuard><AppLayout /></AuthGuard>}>
        <Route index element={<DashboardPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/:id" element={<ProjectDetailPage />} />
        <Route path="projects/:id/board" element={<ProjectBoardPage />} />
        <Route path="projects/:id/revenue" element={<ProjectRevenuePage />} />
        <Route path="projects/:id/meetings" element={<ProjectMeetingsPage />} />
        <Route path="projects/:id/estimates" element={<ProjectEstimatesPage />} />
        <Route path="projects/:id/invoices" element={<ProjectInvoicesPage />} />
        <Route path="projects/:id/settings" element={<ProjectSettingsPage />} />
      </Route>
    </Routes>
  );
}
