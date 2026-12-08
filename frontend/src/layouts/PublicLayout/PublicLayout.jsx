import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  Clock,
  LayoutDashboard,
  LogIn,
  Mail,
  MapPin,
  Menu,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

export default function PublicLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const [villageProfile, setVillageProfile] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);
  const navRef = useRef(null);

  useEffect(() => {
    api
      .get('/profil-desa')
      .then((res) => setVillageProfile(res.data?.data?.profile || null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setOpenDropdown(null);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    };
    const handleClickOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('pointerdown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('pointerdown', handleClickOutside);
    };
  }, []);

  const navLinkClass = ({ isActive }) =>
    `px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-desa-50 text-desa-800 font-semibold'
        : 'text-slate-700 hover:text-desa-700 hover:bg-slate-100'
    }`;

  const dashboardPath = user?.role === 'admin' ? '/admin/dashboard' : '/user/dashboard';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Topbar Informasi Desa */}
      <div className="bg-desa-900 text-desa-50 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-desa-300" aria-hidden="true" />
              {villageProfile?.jam_pelayanan || 'Senin - Jumat, 08.00 - 15.00 WIB'}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-desa-300" aria-hidden="true" />
              {villageProfile?.telepon || '(0281) 000-1234'}
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-desa-300" aria-hidden="true" />
              {villageProfile?.email || 'pelayanan@desadigital.desa.id'}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-desa-200">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Sistem Informasi DesaDigital
            </span>
          </div>
        </div>
      </div>

      {/* Header & Navbar */}
      <header ref={navRef} className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            <Link to="/" className="flex items-center gap-3 shrink-0">
              <img
                src={resolveAssetUrl(villageProfile?.logo || '/uploads/public/logo-desadigital.svg')}
                alt="Logo DesaDigital"
                className="w-10 h-10 rounded-xl object-cover bg-desa-700"
              />
              <div className="leading-tight">
                <span className="block text-lg font-extrabold tracking-tight text-desa-800">
                  DesaDigital
                </span>
                <span className="block text-[11px] font-medium text-slate-500 max-w-[180px] truncate">
                  {villageProfile?.nama_desa || 'Portal Pelayanan Desa'}
                </span>
              </div>
            </Link>

            {/* Desktop Navigation */}
            <nav aria-label="Navigasi Utama" className="hidden lg:flex items-center gap-1">
              <NavLink to="/" end className={navLinkClass}>
                Beranda
              </NavLink>

              {/* Dropdown Profil Desa */}
              <div className="relative">
                <button
                  type="button"
                  aria-expanded={openDropdown === 'profil'}
                  aria-controls="dropdown-profil-desa"
                  onClick={() => setOpenDropdown(openDropdown === 'profil' ? null : 'profil')}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:text-desa-700 hover:bg-slate-100 whitespace-nowrap"
                >
                  Profil Desa
                  <ChevronDown className={`w-4 h-4 transition-transform ${openDropdown === 'profil' ? 'rotate-180' : ''}`} />
                </button>
                {openDropdown === 'profil' && (
                  <ul
                    id="dropdown-profil-desa"
                    className="absolute left-0 mt-2 w-56 rounded-xl bg-white shadow-xl border border-slate-200 py-1.5 z-50"
                  >
                    <li>
                      <Link to="/profil-desa" className="block px-4 py-2 text-sm text-slate-700 hover:bg-desa-50 hover:text-desa-800">
                        Profil &amp; Sejarah Desa
                      </Link>
                    </li>
                    <li>
                      <Link to="/profil-desa#visi-misi" className="block px-4 py-2 text-sm text-slate-700 hover:bg-desa-50 hover:text-desa-800">
                        Visi, Misi &amp; Geografis
                      </Link>
                    </li>
                    <li>
                      <Link to="/profil-desa#perangkat" className="block px-4 py-2 text-sm text-slate-700 hover:bg-desa-50 hover:text-desa-800">
                        Struktur Pemerintahan
                      </Link>
                    </li>
                  </ul>
                )}
              </div>

              {/* Dropdown Layanan */}
              <div className="relative">
                <button
                  type="button"
                  aria-expanded={openDropdown === 'layanan'}
                  aria-controls="dropdown-layanan"
                  onClick={() => setOpenDropdown(openDropdown === 'layanan' ? null : 'layanan')}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:text-desa-700 hover:bg-slate-100 whitespace-nowrap"
                >
                  Layanan
                  <ChevronDown className={`w-4 h-4 transition-transform ${openDropdown === 'layanan' ? 'rotate-180' : ''}`} />
                </button>
                {openDropdown === 'layanan' && (
                  <ul
                    id="dropdown-layanan"
                    className="absolute left-0 mt-2 w-60 rounded-xl bg-white shadow-xl border border-slate-200 py-1.5 z-50"
                  >
                    <li>
                      <Link to="/user/e-surat" className="block px-4 py-2 text-sm text-slate-700 hover:bg-desa-50 hover:text-desa-800">
                        Layanan E-Surat (16 Jenis)
                      </Link>
                    </li>
                    <li>
                      <Link to="/user/emergency" className="block px-4 py-2 text-sm text-slate-700 hover:bg-desa-50 hover:text-desa-800">
                        Laporan Emergency
                      </Link>
                    </li>
                    <li>
                      <Link to="/user/e-complain" className="block px-4 py-2 text-sm text-slate-700 hover:bg-desa-50 hover:text-desa-800">
                        Pengaduan (E-Complain)
                      </Link>
                    </li>
                    <li>
                      <Link to="/user/e-pajak" className="block px-4 py-2 text-sm text-slate-700 hover:bg-desa-50 hover:text-desa-800">
                        Informasi E-Pajak
                      </Link>
                    </li>
                  </ul>
                )}
              </div>

              <NavLink to="/berita" className={navLinkClass}>
                Berita
              </NavLink>
              <NavLink to="/edukasi" className={navLinkClass}>
                Edukasi
              </NavLink>
              <NavLink to="/market" className={navLinkClass}>
                Market
              </NavLink>
              <NavLink to="/demografi" className={navLinkClass}>
                Demografi
              </NavLink>
              <NavLink to="/keuangan" className={navLinkClass}>
                Keuangan
              </NavLink>
              <NavLink to="/kontak" className={navLinkClass}>
                Kontak
              </NavLink>
            </nav>

            {/* Right Actions */}
            <div className="flex items-center gap-2">
              {user ? (
                <Link
                  to={dashboardPath}
                  className="inline-flex items-center gap-2 rounded-xl bg-desa-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-desa-800 transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span className="hidden sm:inline">
                    {user.role === 'admin' ? 'Panel Admin' : 'Dashboard Warga'}
                  </span>
                </Link>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl bg-desa-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-desa-800 transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Login</span>
                </Link>
              )}

              <button
                type="button"
                onClick={() => setMobileOpen(!mobileOpen)}
                className="lg:hidden inline-flex items-center justify-center p-2 rounded-xl text-slate-700 hover:bg-slate-100"
                aria-expanded={mobileOpen}
                aria-controls="mobile-public-menu"
                aria-label="Buka menu navigasi"
              >
                {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileOpen && (
          <nav
            id="mobile-public-menu"
            aria-label="Navigasi Mobile"
            className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1 shadow-lg"
          >
            <NavLink to="/" end className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-desa-50">
              Beranda
            </NavLink>
            <NavLink to="/profil-desa" className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-desa-50">
              Profil Desa
            </NavLink>
            <NavLink to="/berita" className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-desa-50">
              Berita &amp; Pengumuman
            </NavLink>
            <NavLink to="/edukasi" className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-desa-50">
              Edukasi Warga
            </NavLink>
            <NavLink to="/market" className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-desa-50">
              Market UMKM
            </NavLink>
            <NavLink to="/demografi" className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-desa-50">
              Demografi
            </NavLink>
            <NavLink to="/keuangan" className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-desa-50">
              Keuangan (APBDes)
            </NavLink>
            <NavLink to="/kontak" className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-desa-50">
              Kontak &amp; Lokasi
            </NavLink>
            <div className="pt-2 border-t border-slate-100">
              <Link
                to={user ? dashboardPath : '/login'}
                className="block w-full text-center rounded-xl bg-desa-700 px-4 py-2.5 text-sm font-semibold text-white"
              >
                {user ? 'Buka Dashboard' : 'Login / Registrasi Warga'}
              </Link>
            </div>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet context={{ villageProfile }} />
      </main>

      {/* Footer */}
      <footer className="bg-desa-950 text-slate-300 mt-16 border-t border-desa-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <img
                src={resolveAssetUrl(villageProfile?.logo || '/uploads/public/logo-desadigital.svg')}
                alt="Logo DesaDigital"
                className="w-10 h-10 rounded-xl bg-desa-700"
              />
              <div>
                <h2 className="text-lg font-extrabold text-white">DesaDigital</h2>
                <p className="text-xs text-desa-300">{villageProfile?.nama_desa || 'Sistem Informasi Desa'}</p>
              </div>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              {villageProfile?.deskripsi ||
                'Platform layanan publik dan informasi desa yang transparan, cepat, dan mudah diakses oleh seluruh masyarakat.'}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white mb-4">Informasi Publik</h3>
            <ul className="space-y-2 text-sm">
              <li><Link to="/profil-desa" className="hover:text-desa-300">Profil &amp; Pemerintahan Desa</Link></li>
              <li><Link to="/berita" className="hover:text-desa-300">Berita &amp; Pengumuman</Link></li>
              <li><Link to="/edukasi" className="hover:text-desa-300">Edukasi &amp; Program Desa</Link></li>
              <li><Link to="/demografi" className="hover:text-desa-300">Statistik Demografi</Link></li>
              <li><Link to="/keuangan" className="hover:text-desa-300">Transparansi APBDes</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white mb-4">Layanan Digital Warga</h3>
            <ul className="space-y-2 text-sm">
              <li><Link to="/user/e-surat" className="hover:text-desa-300">Layanan E-Surat Online</Link></li>
              <li><Link to="/user/emergency" className="hover:text-desa-300">Laporan Kejadian Emergency</Link></li>
              <li><Link to="/user/e-complain" className="hover:text-desa-300">Pengaduan Masyarakat (E-Complain)</Link></li>
              <li><Link to="/market" className="hover:text-desa-300">Market UMKM Desa</Link></li>
              <li><Link to="/user/e-pajak" className="hover:text-desa-300">Informasi E-Pajak</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white mb-4">Kontak Kantor Desa</h3>
            <ul className="space-y-3 text-sm text-slate-400">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-desa-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{villageProfile?.alamat || 'Jl. Balai Desa Digital No. 1 (Placeholder)'}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-desa-400 shrink-0" aria-hidden="true" />
                <span>{villageProfile?.telepon || '(0281) 000-1234'}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-desa-400 shrink-0" aria-hidden="true" />
                <span>{villageProfile?.email || 'pelayanan@desadigital.desa.id'}</span>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-desa-900 py-5 text-center text-xs text-slate-400 px-4">
          &copy; {new Date().getFullYear()} <strong className="text-white">DesaDigital</strong> — Sistem Informasi dan Pelayanan Desa Digital. Seluruh hak cipta dilindungi.
        </div>
      </footer>
    </div>
  );
}

