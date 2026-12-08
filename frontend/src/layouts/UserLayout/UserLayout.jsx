import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  FileText,
  Home,
  LogOut,
  Menu,
  MessageSquareWarning,
  Percent,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import NotificationBell from '../../components/NotificationBell';

const USER_MENU = [
  { to: '/user/dashboard', label: 'Menu Layanan', icon: Home },
  { to: '/user/e-surat', label: 'Layanan E-Surat', icon: FileText },
  { to: '/user/emergency', label: 'Emergency', icon: AlertTriangle },
  { to: '/user/e-complain', label: 'E-Complain', icon: MessageSquareWarning },
  { to: '/user/e-pajak', label: 'Informasi E-Pajak', icon: Percent },
];

export default function UserLayout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    showToast('Anda telah keluar dari akun warga.');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Green Citizen Header */}
      <header className="sticky top-0 z-30 bg-gradient-to-r from-desa-800 to-desa-700 text-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white/10 hover:bg-white/20"
              aria-label="Buka menu warga"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link to="/user/dashboard" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white text-desa-800 flex items-center justify-center font-extrabold text-sm shadow-sm">
                DD
              </div>
              <div>
                <span className="block font-extrabold text-base leading-tight">DesaDigital</span>
              <span className="block text-[11px] text-desa-100">Layanan Warga</span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <NotificationBell />
            <span className="hidden sm:inline text-sm font-medium">{user?.nama}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/90 hover:bg-rose-600 px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Body with Clean Sidebar + Content */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 flex gap-6">
        {/* Desktop Citizen Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0">
          <div className="sticky top-22 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4">
            <div className="pb-4 mb-3 border-b border-slate-100">
              <p className="text-xs font-semibold uppercase tracking-wider text-desa-700">Akun Warga</p>
              <p className="font-bold text-slate-900 mt-1 truncate">{user?.nama}</p>
              <p className="text-xs text-slate-500 font-mono mt-0.5">NIK: {user?.nik}</p>
            </div>
            <nav aria-label="Menu Layanan Warga" className="space-y-1">
              {USER_MENU.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-desa-700 text-white shadow-sm'
                          : 'text-slate-700 hover:bg-desa-50 hover:text-desa-800'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
            <div className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl p-5 flex flex-col z-10 overflow-y-auto">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <p className="font-extrabold text-desa-800 text-lg">DesaDigital</p>
                  <p className="text-xs text-slate-500">{user?.nama}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                  aria-label="Tutup menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="mt-4 space-y-1 flex-1">
                {USER_MENU.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setDrawerOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                          isActive ? 'bg-desa-700 text-white' : 'text-slate-700 hover:bg-desa-50'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rose-50 text-rose-700 px-4 py-2.5 text-sm font-semibold hover:bg-rose-100"
              >
                <LogOut className="w-4 h-4" />
                Keluar Akun
              </button>
            </div>
          </div>
        )}

        {/* Main Citizen Content */}
        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

