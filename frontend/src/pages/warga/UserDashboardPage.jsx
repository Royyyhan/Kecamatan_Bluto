import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, FileText, MessageSquareWarning, Percent } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const SERVICES = [
  {
    to: '/user/e-surat',
    title: 'E-Surat',
    description: 'Ajukan surat dan pantau proses pengajuan layanan administrasi.',
    icon: FileText,
    style: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    to: '/user/emergency',
    title: 'Layanan Emergensi',
    description: 'Laporkan keadaan darurat kepada aparat desa.',
    icon: AlertTriangle,
    style: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  {
    to: '/user/e-complain',
    title: 'E-Complain Warga',
    description: 'Sampaikan pengaduan atau masukan kepada pemerintah desa.',
    icon: MessageSquareWarning,
    style: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    to: '/user/e-pajak',
    title: 'Informasi E-Pajak',
    description: 'Baca informasi status dan rencana layanan E-Pajak desa.',
    icon: Percent,
    style: 'bg-blue-50 text-blue-700 border-blue-200',
  },
];

export default function UserDashboardPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-gradient-to-r from-desa-800 to-desa-700 text-white p-6 sm:p-8 shadow-md">
        <p className="text-xs font-bold uppercase tracking-wider text-desa-200">Portal Layanan Warga</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">Selamat datang, {user?.nama}</h1>
        <p className="text-sm text-desa-100 mt-2">Pilih layanan desa yang ingin Anda gunakan.</p>
      </section>

      <section aria-label="Daftar layanan" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SERVICES.map(({ to, title, description, icon: Icon, style }) => (
          <Link
            key={to}
            to={to}
            className="group bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-desa-300 transition-all"
          >
            <div className="flex items-start gap-4">
              <span className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${style}`}>
                <Icon className="w-6 h-6" />
              </span>
              <span className="flex-1">
                <span className="block text-lg font-bold text-slate-900">{title}</span>
                <span className="block text-sm text-slate-600 mt-1">{description}</span>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-desa-700 mt-4">
                  Buka layanan <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </span>
              </span>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
