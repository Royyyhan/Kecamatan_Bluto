import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { AdminRoute, GuestOnlyRoute, FullScreenLoader, UserRoute } from './routes/ProtectedRoute';

import UserLayout from './layouts/UserLayout/UserLayout';
import AdminLayout from './layouts/AdminLayout/AdminLayout';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import NotFoundPage from './pages/errors/NotFoundPage';
import UserDashboardPage from './pages/warga/UserDashboardPage';
import UserESuratPage from './pages/warga/UserESuratPage';
import UserEmergencyPage from './pages/warga/UserEmergencyPage';
import UserEComplainPage from './pages/warga/UserEComplainPage';
import UserEPajakPage from './pages/warga/UserEPajakPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminSuratPage from './pages/admin/AdminSuratPage';
import AdminEmergencyPage from './pages/admin/AdminEmergencyPage';
import AdminPengaduanPage from './pages/admin/AdminPengaduanPage';
import BeritaPage from './pages/public/BeritaPage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<BeritaPage />} />
            <Route path="/berita" element={<BeritaPage />} />
            <Route element={<GuestOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>
            <Route element={<UserRoute />}>
              <Route path="/user" element={<UserLayout />}>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<UserDashboardPage />} />
                <Route path="e-surat" element={<UserESuratPage />} />
                <Route path="emergency" element={<UserEmergencyPage />} />
                <Route path="e-complain" element={<UserEComplainPage />} />
                <Route path="e-pajak" element={<UserEPajakPage />} />
              </Route>
            </Route>
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<AdminDashboardPage />} />
                <Route path="surat" element={<AdminSuratPage />} />
                <Route path="emergency" element={<AdminEmergencyPage />} />
                <Route path="pengaduan" element={<AdminPengaduanPage />} />
              </Route>
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
