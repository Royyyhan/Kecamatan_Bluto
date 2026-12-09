import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, PlayCircle, Search } from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { formatDate } from '../../utils/formatters';
import LoadingState from '../../components/LoadingState';
import EmptyState from '../../components/EmptyState';

export default function EdukasiPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchEdukasi = (query = '') => {
    setLoading(true);
    const params = new URLSearchParams({ kategori: 'edukasi', limit: '24' });
    if (query) params.set('search', query);
    api
      .get(`/posts?${params.toString()}`)
      .then((res) => setItems(res.data?.data || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchEdukasi();
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-desa-700 inline-flex items-center gap-1.5">
            <BookOpen className="w-4 h-4" /> Literasi &amp; Program Desa
          </span>
          <h1 className="text-3xl font-extrabold text-slate-900 mt-1">Edukasi Masyarakat</h1>
          <p className="text-sm text-slate-600 mt-1">
            Artikel edukasi, informasi program kerja desa, dokumentasi kegiatan, dan video edukasi warga.
          </p>
        </div>

        <search>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchEdukasi(search.trim());
            }}
            className="flex gap-2"
          >
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari materi edukasi..."
                className="rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm bg-white"
              />
            </div>
            <button type="submit" className="rounded-xl bg-desa-700 px-4 py-2 text-sm font-semibold text-white">
              Cari
            </button>
          </form>
        </search>
      </div>

      {loading ? (
        <LoadingState message="Memuat materi edukasi..." />
      ) : items.length === 0 ? (
        <EmptyState title="Belum ada artikel edukasi" description="Materi edukasi belum tersedia untuk pencarian tersebut." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <Link
              key={item.id}
              to={`/artikel/${item.slug}`}
              className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col"
            >
              <div className="relative">
                <img
                  src={resolveAssetUrl(item.gambar || '/uploads/public/edukasi-esurat.svg')}
                  alt={item.judul}
                  className="w-full h-48 object-cover"
                />
                {item.tautan_video && (
                  <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-slate-900/80 text-white px-3 py-1 text-xs font-semibold">
                    <PlayCircle className="w-4 h-4 text-desa-300" /> Video Edukasi
                  </span>
                )}
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                  <span className="font-semibold text-desa-700">{item.sub_kategori || 'Edukasi'}</span>
                  <span>{formatDate(item.diterbitkan_pada || item.dibuat_pada)}</span>
                </div>
                <h2 className="font-bold text-slate-900 group-hover:text-desa-700 text-lg line-clamp-2">{item.judul}</h2>
                <p className="text-sm text-slate-600 mt-2 line-clamp-3 flex-1">{item.ringkasan}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

