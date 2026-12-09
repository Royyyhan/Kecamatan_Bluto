import { useEffect, useState } from 'react';
import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { formatDate } from '../../utils/formatters';
import { useToast } from '../../contexts/ToastContext';
import LoadingState from '../../components/LoadingState';
import StatusBadge from '../../components/StatusBadge';
import Pagination from '../../components/Pagination';
import Modal from '../../components/Modal';

export default function AdminPostsPage({ defaultCategory = 'berita' }) {
  const { showToast } = useToast();
  const isEdukasi = defaultCategory === 'edukasi';

  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [kategoriFilter, setKategoriFilter] = useState(isEdukasi ? 'edukasi' : '');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    kategori: defaultCategory,
    sub_kategori: '',
    judul: '',
    ringkasan: '',
    konten: '',
    tautan_video: '',
    status: 'published',
  });
  const [gambar, setGambar] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setKategoriFilter(isEdukasi ? 'edukasi' : '');
    setPage(1);
  }, [isEdukasi]);

  const loadPosts = (p = page, kat = kategoriFilter, st = statusFilter, q = search) => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(p), limit: '10' });
    if (kat) params.set('kategori', kat);
    if (st) params.set('status', st);
    if (q.trim()) params.set('search', q.trim());

    api
      .get(`/admin/posts?${params.toString()}`)
      .then((res) => {
        const list = res.data?.data || [];
        const filtered = isEdukasi
          ? list
          : kat
            ? list
            : list.filter((item) => item.kategori !== 'edukasi');
        setRows(filtered);
        setMeta(res.data?.meta || { page: 1, totalPages: 1 });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPosts(page, kategoriFilter, statusFilter, search);
  }, [page, kategoriFilter, statusFilter, defaultCategory]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      kategori: defaultCategory,
      sub_kategori: isEdukasi ? 'Program Desa' : 'Pemerintahan',
      judul: '',
      ringkasan: '',
      konten: '',
      tautan_video: '',
      status: 'published',
    });
    setGambar(null);
    setModalOpen(true);
  };

  const openEdit = (post) => {
    setEditing(post);
    setForm({
      kategori: post.kategori,
      sub_kategori: post.sub_kategori || '',
      judul: post.judul,
      ringkasan: post.ringkasan,
      konten: post.konten,
      tautan_video: post.tautan_video || '',
      status: post.status,
    });
    setGambar(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('kategori', form.kategori);
      fd.append('sub_kategori', form.sub_kategori);
      fd.append('judul', form.judul);
      fd.append('ringkasan', form.ringkasan);
      fd.append('konten', form.konten);
      if (form.tautan_video) fd.append('tautan_video', form.tautan_video);
      fd.append('status', form.status);
      if (gambar) fd.append('gambar', gambar);

      if (editing) {
        await api.put(`/admin/posts/${editing.id}`, fd);
        showToast('Konten berhasil diperbarui.');
      } else {
        await api.post('/admin/posts', fd);
        showToast('Konten baru berhasil disimpan.');
      }
      setModalOpen(false);
      loadPosts(page, kategoriFilter, statusFilter, search);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal menyimpan konten.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Yakin ingin menghapus konten ini?')) return;
    try {
      await api.delete(`/admin/posts/${id}`);
      showToast('Konten berhasil dihapus.');
      loadPosts(page, kategoriFilter, statusFilter, search);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal menghapus konten.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {isEdukasi ? 'Manajemen Edukasi Desa' : 'Manajemen Berita & Pengumuman'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isEdukasi
              ? 'Kelola artikel edukasi, program desa, dokumentasi kegiatan, dan video edukasi.'
              : 'Kelola berita resmi dan pengumuman desa yang tampil pada website publik & dashboard warga.'}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-desa-700 hover:bg-desa-800 px-4 py-2.5 text-sm font-semibold text-white self-start"
        >
          <Plus className="w-4 h-4" /> Tambah {isEdukasi ? 'Edukasi' : 'Berita'}
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3 justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadPosts(1, kategoriFilter, statusFilter, search);
          }}
          className="flex gap-2 flex-1 max-w-md"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul konten..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="rounded-xl bg-desa-700 px-4 py-2 text-sm font-semibold text-white">
            Cari
          </button>
        </form>

        <div className="flex gap-2">
          {!isEdukasi && (
            <select
              aria-label="Filter kategori konten"
              value={kategoriFilter}
              onChange={(e) => {
                setKategoriFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Berita &amp; Pengumuman</option>
              <option value="berita">Berita</option>
              <option value="pengumuman">Pengumuman</option>
            </select>
          )}
          <select
            aria-label="Filter status publikasi"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Semua Status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
        {loading ? (
          <LoadingState />
        ) : (
          <>
            <div tabIndex={0} role="region" aria-label="Tabel daftar konten" className="table-scroll-region">
              <table className="text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Judul</th>
                    <th className="px-4 py-3 font-semibold">Kategori</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Tanggal Publikasi</th>
                    <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">Belum ada konten.</td>
                    </tr>
                  ) : (
                    rows.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <th className="px-4 py-3 flex items-center gap-3">
                          <img
                            src={resolveAssetUrl(p.gambar || '/uploads/public/berita-default.svg')}
                            alt={p.judul}
                            className="w-12 h-10 rounded-lg object-cover shrink-0 border border-slate-200"
                          />
                          <div>
                            <span className="block font-semibold text-slate-900">{p.judul}</span>
                            <span className="block text-xs text-slate-500 font-normal line-clamp-1">{p.ringkasan}</span>
                          </div>
                        </th>
                        <td className="px-4 py-3 text-xs font-semibold uppercase text-desa-700">
                          {p.kategori} {p.sub_kategori ? `(${p.sub_kategori})` : ''}
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                        <td className="px-4 py-3 text-xs text-slate-500">{formatDate(p.diterbitkan_pada || p.dibuat_pada)}</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 text-rose-700 px-2.5 py-1 text-xs font-semibold hover:bg-rose-100"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />
          </>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Konten' : isEdukasi ? 'Tambah Materi Edukasi' : 'Tambah Berita / Pengumuman'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="ap-kat" className="block font-semibold text-slate-800 mb-1">Kategori</label>
              <select
                id="ap-kat"
                value={form.kategori}
                onChange={(e) => setForm((p) => ({ ...p, kategori: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="berita">Berita</option>
                <option value="pengumuman">Pengumuman</option>
                <option value="edukasi">Edukasi</option>
              </select>
            </div>
            <div>
              <label htmlFor="ap-sub" className="block font-semibold text-slate-800 mb-1">Sub-Kategori</label>
              <input
                id="ap-sub"
                type="text"
                placeholder="Contoh: Pemerintahan / Program Desa"
                value={form.sub_kategori}
                onChange={(e) => setForm((p) => ({ ...p, sub_kategori: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="ap-status" className="block font-semibold text-slate-800 mb-1">Status</label>
              <select
                id="ap-status"
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="published">Published (Publikasikan)</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ap-judul" className="block font-semibold text-slate-800 mb-1">Judul</label>
            <input
              id="ap-judul"
              type="text"
              required
              minLength={5}
              value={form.judul}
              onChange={(e) => setForm((p) => ({ ...p, judul: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div>
            <label htmlFor="ap-ringkas" className="block font-semibold text-slate-800 mb-1">Ringkasan</label>
            <textarea
              id="ap-ringkas"
              rows={2}
              required
              minLength={10}
              value={form.ringkasan}
              onChange={(e) => setForm((p) => ({ ...p, ringkasan: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div>
            <label htmlFor="ap-konten" className="block font-semibold text-slate-800 mb-1">Isi Konten Lengkap</label>
            <textarea
              id="ap-konten"
              rows={6}
              required
              minLength={20}
              value={form.konten}
              onChange={(e) => setForm((p) => ({ ...p, konten: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ap-gambar" className="block font-semibold text-slate-800 mb-1">Foto Sampul</label>
              <input
                id="ap-gambar"
                type="file"
                accept="image/*"
                onChange={(e) => setGambar(e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-600"
              />
            </div>
            <div>
              <label htmlFor="ap-video" className="block font-semibold text-slate-800 mb-1">URL Embed Video (Opsional)</label>
              <input
                id="ap-video"
                type="url"
                placeholder="https://www.youtube.com/embed/..."
                value={form.tautan_video}
                onChange={(e) => setForm((p) => ({ ...p, tautan_video: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-desa-700 hover:bg-desa-800 py-2.5 font-semibold text-white disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Konten'}
          </button>
        </form>
      </Modal>
    </div>
  );
}

