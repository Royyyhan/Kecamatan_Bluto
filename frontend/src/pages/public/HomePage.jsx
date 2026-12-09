import { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  FileText,
  Image as ImageIcon,
  MessageSquareWarning,
  Newspaper,
  Percent,
  Search,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { formatDate, formatNumber, formatRupiah } from '../../utils/formatters';
import LoadingState from '../../components/LoadingState';

export default function HomePage() {
  const { villageProfile } = useOutletContext() || {};
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [berita, setBerita] = useState([]);
  const [edukasi, setEdukasi] = useState([]);
  const [products, setProducts] = useState([]);
  const [finances, setFinances] = useState(null);
  const [demografi, setDemografi] = useState([]);
  const [gallery, setGallery] = useState([]);

  useEffect(() => {
    let active = true;
    async function loadHomeData() {
      try {
        const [beritaRes, edukasiRes, prodRes, keuRes, demoRes, galRes] = await Promise.all([
          api.get('/posts?limit=3&kategori=berita'),
          api.get('/posts?limit=3&kategori=edukasi'),
          api.get('/products?limit=4'),
          api.get('/keuangan'),
          api.get('/demografi'),
          api.get('/gallery'),
        ]);
        if (!active) return;
        setBerita(beritaRes.data?.data || []);
        setEdukasi(edukasiRes.data?.data || []);
        setProducts(prodRes.data?.data || []);
        setFinances(keuRes.data?.data || null);
        setDemografi(demoRes.data?.data?.items || []);
        setGallery(galRes.data?.data || []);
      } catch {
        // fallback gracefully
      } finally {
        if (active) setLoading(false);
      }
    }
    loadHomeData();
    return () => {
      active = false;
    };
  }, []);

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    navigate(`/berita?search=${encodeURIComponent(q)}`);
  };

  const pendudukTotal = demografi.find((d) => d.nama_indikator.toLowerCase().includes('penduduk'));
  const kkTotal = demografi.find((d) => d.nama_indikator.toLowerCase().includes('kepala keluarga'));
  const luasWilayah = demografi.find((d) => d.nama_indikator.toLowerCase().includes('luas wilayah'));

  const layananCards = [
    {
      title: 'Layanan E-Surat',
      desc: 'Ajukan 16 jenis surat keterangan, permohonan, hingga surat pernikahan secara online.',
      icon: FileText,
      to: '/user/e-surat',
      color: 'bg-emerald-50 text-emerald-700',
    },
    {
      title: 'Laporan Emergency',
      desc: 'Laporkan kejadian darurat keamanan, bencana, atau kondisi mendesak di lingkungan desa.',
      icon: AlertTriangle,
      to: '/user/emergency',
      color: 'bg-rose-50 text-rose-700',
    },
    {
      title: 'E-Complain Warga',
      desc: 'Sampaikan aspirasi, keluhan infrastruktur, maupun saran pelayanan langsung ke aparat desa.',
      icon: MessageSquareWarning,
      to: '/user/e-complain',
      color: 'bg-amber-50 text-amber-700',
    },
    {
      title: 'Market UMKM Desa',
      desc: 'Jelajahi dan promosikan produk unggulan warga pada kategori Buku, Dapur, Elektronik, dan Fashion.',
      icon: ShoppingBag,
      to: '/market',
      color: 'bg-blue-50 text-blue-700',
    },
    {
      title: 'Informasi E-Pajak',
      desc: 'Informasi kepatuhan pajak masyarakat (saat ini berstatus dalam pengembangan / belum aktif).',
      icon: Percent,
      to: '/user/e-pajak',
      color: 'bg-slate-100 text-slate-700',
    },
    {
      title: 'Demografi & APBDes',
      desc: 'Akses terbuka statistik kependudukan serta laporan transparansi anggaran dan realisasi APBDes.',
      icon: BarChart3,
      to: '/keuangan',
      color: 'bg-teal-50 text-teal-700',
    },
  ];

  const totalPendapatan = finances?.summary?.pendapatan?.anggaran || 0;
  const realisasiPendapatan = finances?.summary?.pendapatan?.realisasi || 0;
  const totalBelanja = finances?.summary?.belanja?.anggaran || 0;
  const realisasiBelanja = finances?.summary?.belanja?.realisasi || 0;

  return (
    <div>
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-desa-950 via-desa-800 to-desa-700 text-white overflow-hidden">
        <div
          className="absolute inset-0 opacity-35 bg-cover bg-center"
          style={{
            backgroundImage: `url(${resolveAssetUrl(villageProfile?.banner || '/uploads/public/banner-desa.svg')})`,
          }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-desa-950/90 via-desa-900/75 to-desa-900/45"
          aria-hidden="true"
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-20 lg:pt-20 lg:pb-24">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-desa-100 backdrop-blur-sm">
              Portal Resmi Sistem Informasi Desa
            </span>
            <h1 className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Selamat Datang di <span className="text-desa-300">DesaDigital</span>
            </h1>
            <p className="mt-4 text-base sm:text-lg text-desa-50/90 leading-relaxed">
              {villageProfile?.tagline ||
                'Layanan administrasi surat online, pengaduan masyarakat, laporan darurat, transparansi APBDes, dan etalase UMKM warga dalam satu portal terpadu.'}
            </p>

            {/* Search Bar */}
            <search className="mt-7">
              <form onSubmit={handleGlobalSearch} className="flex flex-col sm:flex-row gap-2.5 max-w-xl">
                <label htmlFor="hero-search" className="sr-only">
                  Cari berita atau informasi desa
                </label>
                <div className="relative flex-1">
                  <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    id="hero-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari berita, program edukasi, atau informasi desa..."
                    className="w-full rounded-xl bg-white pl-11 pr-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 shadow-lg border-0"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-desa-500 hover:bg-desa-400 text-desa-950 font-bold px-6 py-3 text-sm shadow-lg transition-colors"
                >
                  Cari Informasi
                </button>
              </form>
            </search>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/user/e-surat"
                className="inline-flex items-center gap-2 rounded-xl bg-white text-desa-800 px-5 py-2.5 text-sm font-bold shadow hover:bg-desa-50 transition-colors"
              >
                Ajukan Layanan E-Surat
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/profil-desa"
                className="inline-flex items-center gap-2 rounded-xl bg-white/15 text-white border border-white/25 px-5 py-2.5 text-sm font-semibold hover:bg-white/25 transition-colors"
              >
                Kenali Profil Desa
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Informasi Singkat Desa (Quick Stats Strip) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-10">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-5 shadow-md border border-slate-200/80 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-desa-100 text-desa-700 flex items-center justify-center shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Jumlah Penduduk (Simulasi)</p>
              <p className="text-2xl font-extrabold text-slate-900">
                {pendudukTotal ? `${formatNumber(pendudukTotal.nilai)} ${pendudukTotal.satuan}` : '3.420 Jiwa'}
              </p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-md border border-slate-200/80 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Kepala Keluarga (Simulasi)</p>
              <p className="text-2xl font-extrabold text-slate-900">
                {kkTotal ? `${formatNumber(kkTotal.nilai)} ${kkTotal.satuan}` : '1.045 KK'}
              </p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-md border border-slate-200/80 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Luas Wilayah (Simulasi)</p>
              <p className="text-2xl font-extrabold text-slate-900">
                {luasWilayah ? `${formatNumber(luasWilayah.nilai)} ${luasWilayah.satuan}` : '485,5 Hektar'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Sambutan DesaDigital */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-3 gap-8 items-center">
          <div className="lg:col-span-2">
            <span className="text-xs font-bold uppercase tracking-wider text-desa-700">
              Sambutan Pemerintah Desa
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              Mewujudkan Pelayanan Desa yang Terbuka &amp; Responsif
            </h2>
            <p className="mt-4 text-slate-600 leading-relaxed whitespace-pre-line">
              {villageProfile?.sambutan_kepala_desa ||
                'Selamat datang di Portal Resmi DesaDigital. Platform ini dihadirkan agar seluruh warga desa dapat memperoleh informasi pemerintahan, transparansi APBDes, edukasi desa, serta mengajukan layanan administrasi kapan saja dan di mana saja.'}
            </p>
            <div className="mt-5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-desa-700 text-white font-bold flex items-center justify-center">
                {villageProfile?.nama_kepala_desa?.charAt(0) || 'K'}
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {villageProfile?.nama_kepala_desa || 'Kepala Desa (Placeholder)'}
                </p>
                <p className="text-xs text-slate-500">{villageProfile?.nama_desa || 'Pemerintah DesaDigital'}</p>
              </div>
            </div>
          </div>
          <div className="bg-desa-50 rounded-2xl p-6 border border-desa-100">
            <h3 className="font-bold text-desa-900 text-base">Alur Cepat Warga (SOP)</h3>
            <ol className="mt-3 space-y-2.5 text-sm text-desa-900">
              <li className="flex gap-2.5">
                <span className="w-6 h-6 rounded-full bg-desa-700 text-white text-xs font-bold flex items-center justify-center shrink-0">1</span>
                <span>Buka situs DesaDigital melalui browser perangkat Anda.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="w-6 h-6 rounded-full bg-desa-700 text-white text-xs font-bold flex items-center justify-center shrink-0">2</span>
                <span>Daftar menggunakan NIK (16 digit) &amp; Nomor HP aktif (WA).</span>
              </li>
              <li className="flex gap-2.5">
                <span className="w-6 h-6 rounded-full bg-desa-700 text-white text-xs font-bold flex items-center justify-center shrink-0">3</span>
                <span>Login dengan akun terdaftar untuk mengakses layanan.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="w-6 h-6 rounded-full bg-desa-700 text-white text-xs font-bold flex items-center justify-center shrink-0">4</span>
                <span>Gunakan E-Surat, Emergency, E-Complain, Market, &amp; lainnya.</span>
              </li>
            </ol>
          </div>
        </div>
      </section>

      {/* Dashboard Layanan Publik */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-desa-700">Layanan Digital Terpadu</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">Dashboard Layanan Publik</h2>
          </div>
          <Link to="/login" className="text-sm font-semibold text-desa-700 hover:text-desa-800 inline-flex items-center gap-1">
            Masuk untuk Akses Penuh <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {layananCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                to={card.to}
                className="group bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm hover:shadow-md hover:border-desa-300 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${card.color} mb-4`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-desa-700 transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">{card.desc}</p>
                </div>
                <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-desa-700">
                  Buka Layanan <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {loading ? (
        <LoadingState />
      ) : (
        <>
          {/* Berita Terbaru */}
          <section className="bg-white border-y border-slate-200 py-14">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex items-end justify-between mb-8">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-desa-700 inline-flex items-center gap-1.5">
                    <Newspaper className="w-4 h-4" /> Kabar Desa
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">Berita Terbaru</h2>
                </div>
                <Link to="/berita" className="text-sm font-semibold text-desa-700 hover:text-desa-800 inline-flex items-center gap-1">
                  Semua Berita <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {berita.map((item) => (
                  <Link
                    key={item.id}
                    to={`/artikel/${item.slug}`}
                    className="group bg-slate-50 rounded-2xl overflow-hidden border border-slate-200/80 hover:shadow-md transition-all flex flex-col"
                  >
                    <img
                      src={resolveAssetUrl(item.gambar || '/uploads/public/berita-default.svg')}
                      alt={item.judul}
                      className="w-full h-48 object-cover"
                    />
                    <div className="p-5 flex-1 flex flex-col">
                      <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                        <span className="font-semibold text-desa-700 uppercase">{item.sub_kategori || item.kategori}</span>
                        <span>{formatDate(item.diterbitkan_pada || item.dibuat_pada)}</span>
                      </div>
                      <h3 className="font-bold text-slate-900 group-hover:text-desa-700 line-clamp-2">{item.judul}</h3>
                      <p className="text-sm text-slate-600 mt-2 line-clamp-3 flex-1">{item.ringkasan}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>

          {/* Informasi Edukasi & Market UMKM */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
            {/* Edukasi */}
            <div>
              <div className="flex items-end justify-between mb-6">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-desa-700 inline-flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4" /> Edukasi &amp; Program
                  </span>
                  <h2 className="text-2xl font-extrabold text-slate-900 mt-1">Informasi Edukasi Desa</h2>
                </div>
                <Link to="/edukasi" className="text-sm font-semibold text-desa-700 hover:text-desa-800 inline-flex items-center gap-1">
                  Lihat Semua <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {edukasi.map((item) => (
                  <Link
                    key={item.id}
                    to={`/artikel/${item.slug}`}
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden hover:shadow-md transition-all flex flex-col"
                  >
                    <img
                      src={resolveAssetUrl(item.gambar || '/uploads/public/edukasi-esurat.svg')}
                      alt={item.judul}
                      className="w-full h-44 object-cover"
                    />
                    <div className="p-5 flex-1">
                      <span className="inline-block text-xs font-semibold text-desa-700 bg-desa-50 px-2.5 py-0.5 rounded-full">
                        {item.sub_kategori || 'Edukasi'}
                      </span>
                      <h3 className="font-bold text-slate-900 mt-2 line-clamp-2">{item.judul}</h3>
                      <p className="text-sm text-slate-600 mt-1.5 line-clamp-2">{item.ringkasan}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Produk UMKM */}
            <div>
              <div className="flex items-end justify-between mb-6">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-desa-700 inline-flex items-center gap-1.5">
                    <ShoppingBag className="w-4 h-4" /> Ekonomi Warga
                  </span>
                  <h2 className="text-2xl font-extrabold text-slate-900 mt-1">Produk UMKM Unggulan</h2>
                </div>
                <Link to="/market" className="text-sm font-semibold text-desa-700 hover:text-desa-800 inline-flex items-center gap-1">
                  Jelajahi Market <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {products.map((prod) => (
                  <Link
                    key={prod.id}
                    to="/market"
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden hover:shadow-md transition-all flex flex-col"
                  >
                    <img
                      src={resolveAssetUrl(prod.foto || '/uploads/public/produk-default.svg')}
                      alt={prod.nama_produk}
                      className="w-full h-40 object-cover"
                    />
                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-desa-700">
                          {prod.nama_kategori}
                        </span>
                        <h3 className="font-bold text-slate-900 mt-1 line-clamp-2 text-sm">{prod.nama_produk}</h3>
                      </div>
                      <p className="text-base font-extrabold text-desa-700 mt-3">{formatRupiah(prod.harga)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>

          {/* Transparansi Keuangan APBDes */}
          <section className="bg-desa-900 text-white py-14">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-desa-300 inline-flex items-center gap-1.5">
                    <Wallet className="w-4 h-4" /> Keterbukaan Publik
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-extrabold mt-1">
                    Transparansi Keuangan APBDes {finances?.tahun || 2026}
                  </h2>
                  <p className="text-sm text-desa-200 mt-1">
                    Ringkasan anggaran dan realisasi APBDes (data simulasi untuk demonstrasi sistem).
                  </p>
                </div>
                <Link
                  to="/keuangan"
                  className="inline-flex items-center gap-2 rounded-xl bg-white text-desa-900 px-4 py-2.5 text-sm font-bold hover:bg-desa-50"
                >
                  Lihat Rincian Lengkap <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white/10 backdrop-blur rounded-2xl p-6 border border-white/15">
                  <p className="text-sm font-semibold text-desa-200">Total Pendapatan Desa</p>
                  <p className="text-2xl sm:text-3xl font-extrabold mt-1">{formatRupiah(totalPendapatan)}</p>
                  <p className="text-xs text-desa-200 mt-2">
                    Realisasi tercatat: <strong className="text-white">{formatRupiah(realisasiPendapatan)}</strong>
                  </p>
                </div>
                <div className="bg-white/10 backdrop-blur rounded-2xl p-6 border border-white/15">
                  <p className="text-sm font-semibold text-desa-200">Total Belanja Desa</p>
                  <p className="text-2xl sm:text-3xl font-extrabold mt-1">{formatRupiah(totalBelanja)}</p>
                  <p className="text-xs text-desa-200 mt-2">
                    Realisasi tercatat: <strong className="text-white">{formatRupiah(realisasiBelanja)}</strong>
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Galeri Desa */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14">
            <div className="flex items-end justify-between mb-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-desa-700 inline-flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4" /> Dokumentasi
                </span>
                <h2 className="text-2xl font-extrabold text-slate-900 mt-1">Galeri DesaDigital</h2>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {gallery.slice(0, 3).map((item) => (
                <div key={item.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                  <img
                    src={resolveAssetUrl(item.gambar)}
                    alt={item.judul}
                    className="w-full h-48 object-cover"
                  />
                  <div className="p-4">
                    <span className="text-xs font-semibold text-desa-700">{item.kategori}</span>
                    <h3 className="font-bold text-slate-900 mt-1">{item.judul}</h3>
                    <p className="text-xs text-slate-500 mt-1">{item.deskripsi}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

