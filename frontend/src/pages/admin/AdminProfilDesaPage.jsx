import { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import LoadingState from '../../components/LoadingState';

export default function AdminProfilDesaPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    nama_desa: '',
    kecamatan: '',
    kabupaten: '',
    provinsi: '',
    kode_pos: '',
    tagline: '',
    deskripsi: '',
    sejarah: '',
    visi: '',
    misi: '',
    kondisi_geografis: '',
    sambutan_kepala_desa: '',
    nama_kepala_desa: '',
    alamat: '',
    telepon: '',
    email: '',
    jam_pelayanan: '',
  });
  const [perangkat, setPerangkat] = useState([]);
  const [logoFile, setLogoFile] = useState(null);
  const [bannerFile, setBannerFile] = useState(null);
  const [currentAssets, setCurrentAssets] = useState({ logo: '', banner: '' });

  const [gallery, setGallery] = useState([]);
  const [galForm, setGalForm] = useState({ judul: '', kategori: 'Kegiatan Desa', deskripsi: '' });
  const [galFile, setGalFile] = useState(null);

  const loadData = () => {
    setLoading(true);
    api
      .get('/profil-desa')
      .then((res) => {
        const p = res.data?.data?.profile;
        if (p) {
          setForm({
            nama_desa: p.nama_desa || '',
            kecamatan: p.kecamatan || '',
            kabupaten: p.kabupaten || '',
            provinsi: p.provinsi || '',
            kode_pos: p.kode_pos || '',
            tagline: p.tagline || '',
            deskripsi: p.deskripsi || '',
            sejarah: p.sejarah || '',
            visi: p.visi || '',
            misi: p.misi || '',
            kondisi_geografis: p.kondisi_geografis || '',
            sambutan_kepala_desa: p.sambutan_kepala_desa || '',
            nama_kepala_desa: p.nama_kepala_desa || '',
            alamat: p.alamat || '',
            telepon: p.telepon || '',
            email: p.email || '',
            jam_pelayanan: p.jam_pelayanan || '',
          });
          setPerangkat(Array.isArray(p.perangkat_desa) ? p.perangkat_desa : []);
          setCurrentAssets({ logo: p.logo || '', banner: p.banner || '' });
        }
        setGallery(res.data?.data?.gallery || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      fd.append('perangkat_desa', JSON.stringify(perangkat));
      if (logoFile) fd.append('logo', logoFile);
      if (bannerFile) fd.append('banner', bannerFile);

      await api.put('/admin/profil-desa', fd);
      showToast('Profil DesaDigital berhasil diperbarui.');
      loadData();
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal memperbarui profil desa.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddGallery = async (e) => {
    e.preventDefault();
    if (!galFile) {
      showToast('Pilih file foto galeri terlebih dahulu.', 'error');
      return;
    }
    try {
      const fd = new FormData();
      fd.append('judul', galForm.judul);
      fd.append('kategori', galForm.kategori);
      fd.append('deskripsi', galForm.deskripsi);
      fd.append('gambar', galFile);
      await api.post('/admin/gallery', fd);
      showToast('Foto galeri berhasil ditambahkan.');
      setGalForm({ judul: '', kategori: 'Kegiatan Desa', deskripsi: '' });
      setGalFile(null);
      loadData();
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal menambah galeri.', 'error');
    }
  };

  const handleDeleteGallery = async (id) => {
    try {
      await api.delete(`/admin/gallery/${id}`);
      showToast('Item galeri dihapus.');
      loadData();
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal menghapus galeri.', 'error');
    }
  };

  if (loading) return <LoadingState message="Memuat pengaturan profil desa..." />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Profil Desa</h1>
        <p className="text-sm text-slate-600 mt-1">
          Kelola identitas desa, sejarah, visi &amp; misi, daftar perangkat desa, kontak, logo, banner, dan galeri desa.
        </p>
      </div>

      <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5 text-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pd-nama" className="block font-semibold text-slate-800 mb-1">Nama Desa</label>
            <input
              id="pd-nama"
              type="text"
              required
              value={form.nama_desa}
              onChange={(e) => setForm((p) => ({ ...p, nama_desa: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
            />
          </div>
          <div>
            <label htmlFor="pd-tagline" className="block font-semibold text-slate-800 mb-1">Tagline Portal</label>
            <input
              id="pd-tagline"
              type="text"
              value={form.tagline}
              onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
            />
          </div>
          <div>
            <label htmlFor="pd-kec" className="block font-semibold text-slate-800 mb-1">Kecamatan</label>
            <input
              id="pd-kec"
              type="text"
              value={form.kecamatan}
              onChange={(e) => setForm((p) => ({ ...p, kecamatan: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
            />
          </div>
          <div>
            <label htmlFor="pd-kab" className="block font-semibold text-slate-800 mb-1">Kabupaten / Provinsi</label>
            <input
              id="pd-kab"
              type="text"
              value={form.kabupaten}
              onChange={(e) => setForm((p) => ({ ...p, kabupaten: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
            />
          </div>
        </div>

        <div>
          <label htmlFor="pd-desk" className="block font-semibold text-slate-800 mb-1">Deskripsi Desa</label>
          <textarea
            id="pd-desk"
            rows={2}
            value={form.deskripsi}
            onChange={(e) => setForm((p) => ({ ...p, deskripsi: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pd-visi" className="block font-semibold text-slate-800 mb-1">Visi Desa</label>
            <textarea
              id="pd-visi"
              rows={3}
              value={form.visi}
              onChange={(e) => setForm((p) => ({ ...p, visi: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
            />
          </div>
          <div>
            <label htmlFor="pd-misi" className="block font-semibold text-slate-800 mb-1">Misi Desa</label>
            <textarea
              id="pd-misi"
              rows={3}
              value={form.misi}
              onChange={(e) => setForm((p) => ({ ...p, misi: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pd-sej" className="block font-semibold text-slate-800 mb-1">Sejarah Desa</label>
            <textarea
              id="pd-sej"
              rows={3}
              value={form.sejarah}
              onChange={(e) => setForm((p) => ({ ...p, sejarah: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
            />
          </div>
          <div>
            <label htmlFor="pd-geo" className="block font-semibold text-slate-800 mb-1">Kondisi Geografis</label>
            <textarea
              id="pd-geo"
              rows={3}
              value={form.kondisi_geografis}
              onChange={(e) => setForm((p) => ({ ...p, kondisi_geografis: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pd-kades" className="block font-semibold text-slate-800 mb-1">Nama Kepala Desa</label>
            <input
              id="pd-kades"
              type="text"
              value={form.nama_kepala_desa}
              onChange={(e) => setForm((p) => ({ ...p, nama_kepala_desa: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
            />
          </div>
          <div>
            <label htmlFor="pd-jam" className="block font-semibold text-slate-800 mb-1">Jam Pelayanan</label>
            <input
              id="pd-jam"
              type="text"
              value={form.jam_pelayanan}
              onChange={(e) => setForm((p) => ({ ...p, jam_pelayanan: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
            />
          </div>
          <div>
            <label htmlFor="pd-telp" className="block font-semibold text-slate-800 mb-1">Telepon</label>
            <input
              id="pd-telp"
              type="text"
              value={form.telepon}
              onChange={(e) => setForm((p) => ({ ...p, telepon: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
            />
          </div>
          <div>
            <label htmlFor="pd-email" className="block font-semibold text-slate-800 mb-1">Email Resmi</label>
            <input
              id="pd-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
            />
          </div>
        </div>

        <div>
          <label htmlFor="pd-alamat" className="block font-semibold text-slate-800 mb-1">Alamat Kantor Desa</label>
          <input
            id="pd-alamat"
            type="text"
            value={form.alamat}
            onChange={(e) => setForm((p) => ({ ...p, alamat: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
          />
        </div>

        <div>
          <label htmlFor="pd-samb" className="block font-semibold text-slate-800 mb-1">Sambutan Kepala Desa</label>
          <textarea
            id="pd-samb"
            rows={3}
            value={form.sambutan_kepala_desa}
            onChange={(e) => setForm((p) => ({ ...p, sambutan_kepala_desa: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2"
          />
        </div>

        {/* Perangkat Desa Editor */}
        <div className="pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-slate-900">Daftar Perangkat Desa</h2>
            <button
              type="button"
              onClick={() => setPerangkat((p) => [...p, { nama: '', jabatan: '', nip: '-' }])}
              className="inline-flex items-center gap-1 rounded-lg bg-desa-50 text-desa-800 px-3 py-1.5 text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Perangkat
            </button>
          </div>
          <div className="space-y-2">
            {perangkat.map((item, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Nama Lengkap"
                  value={item.nama}
                  onChange={(e) => {
                    const next = [...perangkat];
                    next[idx] = { ...next[idx], nama: e.target.value };
                    setPerangkat(next);
                  }}
                  className="sm:col-span-5 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Jabatan"
                  value={item.jabatan}
                  onChange={(e) => {
                    const next = [...perangkat];
                    next[idx] = { ...next[idx], jabatan: e.target.value };
                    setPerangkat(next);
                  }}
                  className="sm:col-span-6 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setPerangkat((p) => p.filter((_, i) => i !== idx))}
                  className="sm:col-span-1 inline-flex items-center justify-center rounded-xl bg-rose-50 text-rose-700 p-2 hover:bg-rose-100"
                  aria-label="Hapus perangkat"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Logo & Banner */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label htmlFor="pd-logo" className="block font-semibold text-slate-800 mb-1">Logo Desa</label>
            {currentAssets.logo && (
              <img src={resolveAssetUrl(currentAssets.logo)} alt="Logo saat ini" className="w-14 h-14 rounded-xl mb-2 object-cover border" />
            )}
            <input id="pd-logo" type="file" accept="image/*" onChange={(e) => setLogoFile(e.target.files?.[0] || null)} className="text-xs" />
          </div>
          <div>
            <label htmlFor="pd-banner" className="block font-semibold text-slate-800 mb-1">Banner Hero Desa</label>
            {currentAssets.banner && (
              <img src={resolveAssetUrl(currentAssets.banner)} alt="Banner saat ini" className="w-full h-20 rounded-xl mb-2 object-cover border" />
            )}
            <input id="pd-banner" type="file" accept="image/*" onChange={(e) => setBannerFile(e.target.files?.[0] || null)} className="text-xs" />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-desa-700 hover:bg-desa-800 px-6 py-3 font-semibold text-white disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Menyimpan...' : 'Simpan Profil Desa'}
        </button>
      </form>

      {/* Manajemen Galeri Desa */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <h2 className="text-lg font-bold text-slate-900">Galeri Dokumentasi Desa</h2>

        <form onSubmit={handleAddGallery} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end text-sm bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <div>
            <label htmlFor="gal-judul" className="block font-semibold text-slate-700 mb-1 text-xs">Judul Foto</label>
            <input
              id="gal-judul"
              type="text"
              required
              value={galForm.judul}
              onChange={(e) => setGalForm((p) => ({ ...p, judul: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white"
            />
          </div>
          <div>
            <label htmlFor="gal-kat" className="block font-semibold text-slate-700 mb-1 text-xs">Kategori</label>
            <input
              id="gal-kat"
              type="text"
              value={galForm.kategori}
              onChange={(e) => setGalForm((p) => ({ ...p, kategori: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white"
            />
          </div>
          <div>
            <label htmlFor="gal-file" className="block font-semibold text-slate-700 mb-1 text-xs">Pilih Foto</label>
            <input
              id="gal-file"
              type="file"
              accept="image/*"
              onChange={(e) => setGalFile(e.target.files?.[0] || null)}
              className="block w-full text-xs"
            />
          </div>
          <button type="submit" className="rounded-xl bg-desa-700 hover:bg-desa-800 py-2.5 px-4 font-semibold text-white">
            Unggah ke Galeri
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {gallery.map((g) => (
            <div key={g.id} className="rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
              <img src={resolveAssetUrl(g.gambar)} alt={g.judul} className="w-full h-40 object-cover" />
              <div className="p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-sm text-slate-900 truncate">{g.judul}</p>
                  <p className="text-xs text-slate-500">{g.kategori}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteGallery(g.id)}
                  className="p-2 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 shrink-0"
                  aria-label="Hapus foto galeri"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

