import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, FileText, MessageSquareWarning, Newspaper, Percent, Search } from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatDate } from '../../utils/formatters';
import LoadingState from '../../components/LoadingState';
import EmptyState from '../../components/EmptyState';

const SERVICES = [
  { to: '/user/e-surat', title: 'E-Surat', description: 'Ajukan surat dan pantau proses administrasi.', icon: FileText },
  { to: '/user/emergency', title: 'Layanan Emergensi', description: 'Kirim laporan keadaan darurat kepada aparat desa.', icon: AlertTriangle },
  { to: '/user/e-complain', title: 'E-Complain Warga', description: 'Sampaikan pengaduan atau masukan kepada desa.', icon: MessageSquareWarning },
  { to: '/user/e-pajak', title: 'Informasi E-Pajak', description: 'Lihat informasi dan status layanan E-Pajak.', icon: Percent },
];

export default function BeritaPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    api.get('/gallery')
      .then((res) => setItems(res.data?.data || []))
      .catch((err) => setError(err.friendlyMessage || 'Berita desa gagal dimuat.'))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(
    () => [...new Set(items.map((item) => item.kategori).filter(Boolean))],
    [items]
  );
  const visibleItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id');
    return items.filter((item) => {
      const matchesCategory = !category || item.kategori === category;
      const matchesSearch = !query || `${item.judul} ${item.deskripsi} ${item.kategori}`.toLocaleLowerCase('id').includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [items, category, search]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="font-extrabold text-desa-800 text-lg">DesaDigital</Link>
          <Link
            to={user ? (user.role === 'admin' ? '/admin/dashboard' : '/user/dashboard') : '/login'}
            className="rounded-xl bg-desa-700 hover:bg-desa-800 px-4 py-2 text-sm font-semibold text-white"
          >
            {user ? 'Buka Layanan' : 'Login untuk Layanan'}
          </Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <section className="mb-12" aria-labelledby="services-heading">
          <div className="mb-5">
            <h1 id="services-heading" className="text-2xl font-extrabold text-slate-900">Layanan Warga</h1>
            <p className="text-sm text-slate-600 mt-1">Pilih layanan untuk melanjutkan. Login diperlukan untuk mengakses setiap layanan.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {SERVICES.map(({ to, title, description, icon: Icon }) => (
              <Link key={to} to={to} className="group bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-desa-300 transition-all">
                <span className="w-11 h-11 rounded-xl bg-desa-50 text-desa-700 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </span>
                <span className="block font-bold text-slate-900 mt-4 group-hover:text-desa-700">{title}</span>
                <span className="block text-xs text-slate-600 mt-1">{description}</span>
                <span className="block text-xs font-semibold text-desa-700 mt-3">Login untuk mengakses</span>
              </Link>
            ))}
          </div>
        </section>

        <div className="mb-8">
          <span className="text-xs font-bold uppercase tracking-wider text-desa-700 inline-flex items-center gap-1.5">
            <Newspaper className="w-4 h-4" /> Informasi Desa
          </span>
          <h2 className="text-3xl font-extrabold text-slate-900 mt-1">Berita dan Kegiatan Desa</h2>
          <p className="text-sm text-slate-600 mt-1">Informasi dan dokumentasi kegiatan terbaru dari desa.</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-8 flex flex-col sm:flex-row gap-3">
          <label className="relative flex-1">
            <span className="sr-only">Cari berita desa</span>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari berita atau kegiatan..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2.5 text-sm"
            />
          </label>
          <select
            aria-label="Filter kategori berita"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-700"
          >
            <option value="">Semua kategori</option>
            {categories.map((itemCategory) => <option key={itemCategory} value={itemCategory}>{itemCategory}</option>)}
          </select>
        </div>

        {loading ? (
          <LoadingState message="Memuat berita desa..." />
        ) : error ? (
          <EmptyState title="Berita belum dapat dimuat" description={error} />
        ) : visibleItems.length === 0 ? (
          <EmptyState title="Berita tidak ditemukan" description="Belum ada berita yang sesuai dengan pencarian Anda." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleItems.map((item) => (
              <article key={item.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <img
                  src={resolveAssetUrl(item.gambar || '/uploads/public/berita-default.svg')}
                  alt={item.judul}
                  className="w-full h-48 object-cover"
                />
                <div className="p-5">
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-500 mb-2">
                    <span className="px-2.5 py-1 rounded-full bg-desa-50 text-desa-700 font-semibold">{item.kategori}</span>
                    <time dateTime={item.tanggal}>{formatDate(item.tanggal || item.dibuat_pada)}</time>
                  </div>
                  <h2 className="font-bold text-slate-900 text-lg">{item.judul}</h2>
                  <p className="text-sm text-slate-600 mt-2 whitespace-pre-line">{item.deskripsi}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
