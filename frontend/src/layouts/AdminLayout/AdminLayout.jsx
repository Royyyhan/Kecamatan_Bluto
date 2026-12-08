import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronRight,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareWarning,
  Shield,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import NotificationBell from '../../components/NotificationBell';

const ADMIN_MENU = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/surat', label: 'Manajemen E-Surat', icon: FileText },
  { to: '/admin/emergency', label: 'Manajemen Emergency', icon: AlertTriangle },
  { to: '/admin/pengaduan', label: 'Manajemen Pengaduan', icon: MessageSquareWarning },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const currentItem = ADMIN_MENU.find((item) => location.pathname.startsWith(item.to));

  const handleLogout = async () => {
    await logout();
    showToast('Anda telah keluar dari Panel Admin DesaDigital.');
    navigate('/login');
  };

  const SidebarContent = ({ onNavigate }) => (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200">
      <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between">
        <Link to="/admin/dashboard" className="flex items-center gap-3" onClick={onNavigate}>
          <div className="w-10 h-10 rounded-xl bg-desa-600 text-white flex items-center justify-center shadow-lg shadow-desa-900/40">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <span className="block text-base font-extrabold text-white tracking-tight">DesaDigital</span>
            <span className="block text-[11px] font-medium text-desa-400">Admin Aparat Desa</span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Tutup sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Menu Administrasi Desa" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {ADMIN_MENU.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-desa-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800 space-y-2">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-68 shrink-0 sticky top-0 h-screen" style={{ width: '17rem' }}>
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            <SidebarContent onNavigate={() => setSidebarOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Admin Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar + Breadcrumb */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-700 hover:bg-slate-100"
              aria-label="Buka sidebar admin"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-slate-500 truncate">
              <Link to="/admin/dashboard" className="hover:text-desa-700 font-medium">
                Admin DesaDigital
              </Link>
              <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" />
              <span className="font-semibold text-slate-900 truncate">
                {currentItem?.label || 'Panel Administrasi'}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell variant="light" />
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-slate-900 leading-tight">{user?.nama}</p>
              <p className="text-[11px] font-medium text-desa-700 uppercase tracking-wider">Aparat Desa (Admin)</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-desa-100 text-desa-800 font-bold flex items-center justify-center text-sm ring-1 ring-desa-200">
              {user?.nama?.charAt(0)?.toUpperCase() || 'A'}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

