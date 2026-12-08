import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="text-center max-w-md bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
        <p className="text-6xl font-extrabold text-desa-700">404</p>
        <h1 className="text-2xl font-bold text-slate-900 mt-3">Halaman Tidak Ditemukan</h1>
        <p className="text-sm text-slate-600 mt-2">
          Maaf, halaman yang Anda tuju tidak tersedia atau telah dipindahkan.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-desa-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-desa-800"
        >
          <Home className="w-4 h-4" />
          Kembali ke Beranda
        </Link>
      </div>
    </div>
  );
}

