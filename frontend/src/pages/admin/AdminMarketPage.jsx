import { useEffect, useState } from 'react';
import { Check, Edit3, Plus, Search, Trash2, XCircle } from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { formatRupiah } from '../../utils/formatters';
import { useToast } from '../../contexts/ToastContext';
import LoadingState from '../../components/LoadingState';
import StatusBadge from '../../components/StatusBadge';
import Pagination from '../../components/Pagination';
import Modal from '../../components/Modal';

export default function AdminMarketPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ category_id: '', nama_produk: '', deskripsi: '', harga: '', kontak_penjual: '' });
  const [foto, setFoto] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/products/categories').then((res) => setCategories(res.data?.data || []));
  }, []);

  const loadProducts = (p = page, st = statusFilter, cat = categoryFilter, q = search) => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(p), limit: '10' });
    if (st) params.set('status', st);
    if (cat) params.set('category_id', cat);
    if (q.trim()) params.set('search', q.trim());

    api
      .get(`/admin/products?${params.toString()}`)
      .then((res) => {
        setProducts(res.data?.data || []);
        setMeta(res.data?.meta || { page: 1, totalPages: 1 });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProducts(page, statusFilter, categoryFilter, search);
  }, [page, statusFilter, categoryFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      category_id: categories[0] ? String(categories[0].id) : '',
      nama_produk: '',
      deskripsi: '',
      harga: '',
      kontak_penjual: '',
    });
    setFoto(null);
    setModalOpen(true);
  };

  const openEdit = (prod) => {
    setEditing(prod);
    setForm({
      category_id: String(prod.category_id),
      nama_produk: prod.nama_produk,
      deskripsi: prod.deskripsi,
      harga: String(prod.harga),
      kontak_penjual: prod.kontak_penjual || '',
    });
    setFoto(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('category_id', form.category_id);
      fd.append('nama_produk', form.nama_produk);
      fd.append('deskripsi', form.deskripsi);
      fd.append('harga', form.harga);
      if (form.kontak_penjual) fd.append('kontak_penjual', form.kontak_penjual);
      if (foto) fd.append('foto', foto);

      if (editing) {
        await api.put(`/products/${editing.id}`, fd);
        showToast('Produk berhasil diperbarui.');
      } else {
        await api.post('/products', fd);
        showToast('Produk baru berhasil ditambahkan & dipublikasikan.');
      }
      setModalOpen(false);
      loadProducts(page, statusFilter, categoryFilter, search);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal menyimpan produk.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleModerate = async (id, status) => {
    try {
      await api.patch(`/admin/products/${id}/status`, { status });
      showToast(`Status publikasi produk diubah menjadi ${status}.`);
      loadProducts(page, statusFilter, categoryFilter, search);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal memperbarui status produk.', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Yakin ingin menghapus produk ini?')) return;
    try {
      await api.delete(`/products/${id}`);
      showToast('Produk berhasil dihapus.');
      loadProducts(page, statusFilter, categoryFilter, search);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal menghapus produk.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Manajemen Market UMKM</h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola produk UMKM desa dan moderasi produk yang dikirimkan oleh warga.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-desa-700 hover:bg-desa-800 px-4 py-2.5 text-sm font-semibold text-white self-start"
        >
          <Plus className="w-4 h-4" /> Tambah Produk
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row gap-3 justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadProducts(1, statusFilter, categoryFilter, search);
          }}
          className="flex gap-2 flex-1 max-w-md"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari produk atau penjual..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="rounded-xl bg-desa-700 px-4 py-2 text-sm font-semibold text-white">
            Cari
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter kategori produk"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.nama_kategori}</option>
            ))}
          </select>
          <select
            aria-label="Filter status produk"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Semua Status</option>
            <option value="pending">Pending Moderasi</option>
            <option value="published">Published</option>
            <option value="rejected">Rejected</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
        {loading ? (
          <LoadingState />
        ) : (
          <>
            <div tabIndex={0} role="region" aria-label="Tabel produk market" className="table-scroll-region">
              <table className="text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Produk</th>
                    <th className="px-4 py-3 font-semibold">Kategori</th>
                    <th className="px-4 py-3 font-semibold">Harga</th>
                    <th className="px-4 py-3 font-semibold">Penjual</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">Belum ada produk.</td>
                    </tr>
                  ) : (
                    products.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <th className="px-4 py-3 flex items-center gap-3">
                          <img
                            src={resolveAssetUrl(p.foto || '/uploads/public/produk-default.svg')}
                            alt={p.nama_produk}
                            className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                          <span className="font-semibold text-slate-900">{p.nama_produk}</span>
                        </th>
                        <td className="px-4 py-3 text-slate-700">{p.nama_kategori}</td>
                        <td className="px-4 py-3 font-bold text-desa-700">{formatRupiah(p.harga)}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">{p.penjual_nama}</td>
                        <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                          {p.status !== 'published' && (
                            <button
                              type="button"
                              onClick={() => handleModerate(p.id, 'published')}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 text-emerald-700 px-2.5 py-1 text-xs font-semibold hover:bg-emerald-100"
                            >
                              <Check className="w-3.5 h-3.5" /> Publikasikan
                            </button>
                          )}
                          {p.status !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => handleModerate(p.id, 'rejected')}
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-50 text-amber-700 px-2.5 py-1 text-xs font-semibold hover:bg-amber-100"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Tolak
                            </button>
                          )}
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

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Produk' : 'Tambah Produk Baru'}>
        <form onSubmit={handleSave} className="space-y-4 text-sm">
          <div>
            <label htmlFor="am-cat" className="block font-semibold text-slate-800 mb-1">Kategori</label>
            <select
              id="am-cat"
              value={form.category_id}
              onChange={(e) => setForm((p) => ({ ...p, category_id: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.nama_kategori}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="am-nama" className="block font-semibold text-slate-800 mb-1">Nama Produk</label>
            <input
              id="am-nama"
              type="text"
              required
              value={form.nama_produk}
              onChange={(e) => setForm((p) => ({ ...p, nama_produk: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="am-desk" className="block font-semibold text-slate-800 mb-1">Deskripsi</label>
            <textarea
              id="am-desk"
              rows={3}
              required
              value={form.deskripsi}
              onChange={(e) => setForm((p) => ({ ...p, deskripsi: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="am-harga" className="block font-semibold text-slate-800 mb-1">Harga (Rp)</label>
              <input
                id="am-harga"
                type="number"
                min={0}
                required
                value={form.harga}
                onChange={(e) => setForm((p) => ({ ...p, harga: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="am-wa" className="block font-semibold text-slate-800 mb-1">Kontak Penjual</label>
              <input
                id="am-wa"
                type="tel"
                value={form.kontak_penjual}
                onChange={(e) => setForm((p) => ({ ...p, kontak_penjual: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label htmlFor="am-foto" className="block font-semibold text-slate-800 mb-1">Foto Produk</label>
            <input
              id="am-foto"
              type="file"
              accept="image/*"
              onChange={(e) => setFoto(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-600"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-desa-700 hover:bg-desa-800 py-2.5 font-semibold text-white disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Produk'}
          </button>
        </form>
      </Modal>
    </div>
  );
}

