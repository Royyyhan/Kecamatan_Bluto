import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, User } from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { formatDate } from '../../utils/formatters';
import LoadingState from '../../components/LoadingState';

export default function PostDetailPage() {
  const { slug } = useParams();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .get(`/posts/${slug}`)
      .then((res) => setPost(res.data?.data || null))
      .catch((err) => setError(err.friendlyMessage || 'Artikel tidak ditemukan.'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <LoadingState message="Memuat artikel..." />;

  if (error || !post) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Artikel Tidak Ditemukan</h1>
        <p className="text-sm text-slate-600 mt-2">{error}</p>
        <Link to="/berita" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-desa-700">
          <ArrowLeft className="w-4 h-4" /> Kembali ke daftar berita
        </Link>
      </div>
    );
  }

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link
        to={post.kategori === 'edukasi' ? '/edukasi' : '/berita'}
        className="inline-flex items-center gap-2 text-sm font-semibold text-desa-700 hover:text-desa-800 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Kembali ke {post.kategori === 'edukasi' ? 'Halaman Edukasi' : 'Daftar Berita'}
      </Link>

      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
        <img
          src={resolveAssetUrl(post.gambar || '/uploads/public/berita-default.svg')}
          alt={post.judul}
          className="w-full h-64 sm:h-96 object-cover"
        />

        <div className="p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mb-4">
            <span className="px-3 py-1 rounded-full bg-desa-50 text-desa-800 font-bold uppercase">
              {post.kategori} {post.sub_kategori ? `• ${post.sub_kategori}` : ''}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4" /> {formatDate(post.diterbitkan_pada || post.dibuat_pada, true)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <User className="w-4 h-4" /> {post.author_nama || 'Redaksi DesaDigital'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 leading-tight">{post.judul}</h1>
          <p className="mt-4 text-base sm:text-lg text-slate-600 font-medium leading-relaxed border-l-4 border-desa-600 pl-4">
            {post.ringkasan}
          </p>

          {post.tautan_video && (
            <div className="mt-8 rounded-2xl overflow-hidden border border-slate-200 aspect-video bg-slate-900">
              <iframe
                src={post.tautan_video}
                title={post.judul}
                className="w-full h-full"
                allowFullScreen
              />
            </div>
          )}

          <div className="mt-8 text-slate-700 leading-relaxed whitespace-pre-line text-base">
            {post.konten}
          </div>
        </div>
      </div>
    </article>
  );
}

