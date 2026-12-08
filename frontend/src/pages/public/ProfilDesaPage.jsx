import { useEffect, useState } from 'react';
import { Building2, Compass, MapPin, ShieldCheck, Users } from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import LoadingState from '../../components/LoadingState';

export default function ProfilDesaPage() {
  const [profile, setProfile] = useState(null);
  const [gallery, setGallery] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/profil-desa')
      .then((res) => {
        setProfile(res.data?.data?.profile || null);
        setGallery(res.data?.data?.gallery || []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState message="Memuat profil desa..." />;

  const perangkat = Array.isArray(profile?.perangkat_desa) ? profile.perangkat_desa : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="h-52 sm:h-64 bg-desa-900 relative">
          <img
            src={resolveAssetUrl(profile?.banner || '/uploads/public/banner-desa.svg')}
            alt="Banner DesaDigital"
            className="w-full h-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-desa-950/95 via-desa-950/55 to-desa-950/20 flex items-end p-6 sm:p-8">
            <div className="text-white">
              <span className="text-xs font-bold uppercase tracking-wider text-desa-300">Profil Resmi Desa</span>
              <h1 className="text-2xl sm:text-4xl font-extrabold mt-1">
                {profile?.nama_desa || 'Desa Digital Nusantara'}
              </h1>
              <p className="text-sm text-desa-100 mt-1">
                {[profile?.kecamatan, profile?.kabupaten, profile?.provinsi].filter(Boolean).join(' • ')}
              </p>
            </div>
          </div>
        </div>
        <div className="p-6 sm:p-8">
          <p className="text-slate-700 leading-relaxed">{profile?.deskripsi}</p>
        </div>
      </div>

      {/* Sejarah & Kondisi Geografis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-desa-100 text-desa-700 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">Sejarah Desa</h2>
          </div>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">
            {profile?.sejarah || 'Informasi sejarah desa dapat dikelola melalui panel admin.'}
          </p>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">Kondisi Geografis &amp; Wilayah</h2>
          </div>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">
            {profile?.kondisi_geografis || 'Informasi geografis desa dapat dikelola melalui panel admin.'}
          </p>
          <dl className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-slate-500 text-xs">Alamat Kantor</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{profile?.alamat || '-'}</dd>
            </div>
            <div>
              <dt className="text-slate-500 text-xs">Kode Pos</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{profile?.kode_pos || '-'}</dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Visi dan Misi */}
      <section id="visi-misi" className="bg-desa-900 text-white rounded-3xl p-6 sm:p-10 shadow-md">
        <div className="flex items-center gap-3 mb-6">
          <Compass className="w-6 h-6 text-desa-300" />
          <h2 className="text-2xl font-extrabold">Visi &amp; Misi Pemerintahan Desa</h2>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white/10 rounded-2xl p-6 border border-white/15">
            <h3 className="text-sm font-bold uppercase tracking-wider text-desa-300 mb-2">Visi Desa</h3>
            <p className="text-base sm:text-lg font-medium leading-relaxed">{profile?.visi}</p>
          </div>
          <div className="bg-white/10 rounded-2xl p-6 border border-white/15">
            <h3 className="text-sm font-bold uppercase tracking-wider text-desa-300 mb-2">Misi Desa</h3>
            <p className="text-sm sm:text-base text-desa-50 leading-relaxed whitespace-pre-line">{profile?.misi}</p>
          </div>
        </div>
      </section>

      {/* Struktur Pemerintahan & Perangkat Desa */}
      <section id="perangkat" className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-desa-100 text-desa-700 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Struktur Pemerintahan &amp; Perangkat Desa</h2>
            <p className="text-xs text-slate-500">Daftar perangkat desa (placeholder dapat diperbarui oleh Admin Desa).</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {perangkat.map((p, idx) => (
            <div key={idx} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-desa-700 text-white font-bold flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-slate-900 text-sm truncate">{p.nama}</p>
                <p className="text-xs font-medium text-desa-700">{p.jabatan}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Galeri Dokumentasi */}
      {gallery.length > 0 && (
        <section>
          <h2 className="text-2xl font-extrabold text-slate-900 mb-5">Galeri Kegiatan Desa</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {gallery.map((item) => (
              <div key={item.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <img src={resolveAssetUrl(item.gambar)} alt={item.judul} className="w-full h-48 object-cover" />
                <div className="p-4">
                  <span className="text-xs font-semibold text-desa-700">{item.kategori}</span>
                  <h3 className="font-bold text-slate-900 mt-1">{item.judul}</h3>
                  <p className="text-xs text-slate-500 mt-1">{item.deskripsi}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

