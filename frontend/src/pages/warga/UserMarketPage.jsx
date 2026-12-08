import { useEffect, useState } from 'react';
import { Edit3, MessageCircle, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { formatRupiah, getWhatsAppLink } from '../../utils/formatters';
import { useToast } from '../../contexts/ToastContext';
import LoadingState from '../../components/LoadingState';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';

export default function UserMarketPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('jelajah'); // 'jelajah' | 'produk-saya'
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [myProducts, setMyProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedCat, setSelectedCat] = useState('');
  const [search, setSearch] = useState('');
  const [detailProd, setDetailProd] = useState(null);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState(null);
  const [form, setForm] = useState({
    category_id: '',
    nama_produk: '',
    deskripsi: '',
    harga: '',
    kontak_penjual: '',
  });
  const [foto, setFoto] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadAll = async (catSlug = selectedCat, query = search) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '24' });
      if (catSlug) params.set('kategori', catSlug);
      if (query.trim()) params.set('search', query.trim());

      const [catRes, pubRes, myRes] = await Promise.all([
        api.get('/products/categories'),
        api.get(`/products?${params.toString()}`),
        api.get('/products/my?limit=50'),
      ]);
      const cats = catRes.data?.data || [];
      setCategories(cats);
      setProducts(pubRes.data?.data || []);
      setMyProducts(myRes.data?.data || []);
      if (!form.category_id && cats[0]) {
        setForm((p) => ({ ...p, category_id: String(cats[0].id) }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll(selectedCat, '');
  }, [selectedCat]);

  const openCreateModal = () => {
    setEditingProd(null);
    setForm({
      category_id: categories[0] ? String(categories[0].id) : '',
      nama_produk: '',
      deskripsi: '',
      harga: '',
      kontak_penjual: '',
    });
    setFoto(null);
    setFormModalOpen(true);
  };

  const openEditModal = (prod) => {
    setEditingProd(prod);
    setForm({
      category_id: String(prod.category_id),
      nama_produk: prod.nama_produk,
      deskripsi: prod.deskripsi,
      harga: String(prod.harga),
      kontak_penjual: prod.kontak_penjual || '',
    });
    setFoto(null);
    setFormModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('category_id', form.category_id);
      fd.append('nama_produk', form.nama_produk);
      fd.append('deskripsi', form.deskripsi);
      fd.append('harga', form.harga);
      if (form.kontak_penjual) fd.append('kontak_penjual', form.kontak_penjual);
      if (foto) fd.append('foto', foto);

      if (editingProd) {
        await api.put(`/products/${editingProd.id}`, fd);
        showToast('Produk diperbarui dan dikirim ulang untuk moderasi.');
      } else {
        const res = await api.post('/products', fd);
        showToast(res.data?.message || 'Produk berhasil dikirim.');
      }
      setFormModalOpen(false);
      await loadAll(selectedCat, search);
      setTab('produk-saya');
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal menyimpan produk.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Yakin ingin menghapus produk ini?')) return;
    try {
      await api.delete(`/products/${id}`);
      showToast('Produk berhasil dihapus.');
      loadAll(selectedCat, search);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal menghapus produk.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Market UMKM Desa</h1>
          <p className="text-sm text-slate-600 mt-1">
            Jelajahi produk warga atau unggah produk usaha Anda sendiri (kategori Buku, Dapur, Elektronik, Fashion).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="flex rounded-xl bg-white p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => setTab('jelajah')}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold ${
                tab === 'jelajah' ? 'bg-desa-700 text-white' : 'text-slate-600'
              }`}
            >
              Semua Produk
            </button>
            <button
              type="button"
              onClick={() => setTab('produk-saya')}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold ${
                tab === 'produk-saya' ? 'bg-desa-700 text-white' : 'text-slate-600'
              }`}
            >
              Produk Saya ({myProducts.length})
            </button>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-desa-700 hover:bg-desa-800 px-4 py-2 text-sm font-semibold text-white"
          >
            <Plus className="w-4 h-4" /> Tambah Produk
          </button>
        </div>
      </div>

      {tab === 'jelajah' && (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3 justify-between">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCat('')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold ${
                  selectedCat === '' ? 'bg-desa-700 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Semua
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCat(c.slug)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold ${
                    selectedCat === c.slug ? 'bg-desa-700 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {c.nama_kategori}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadAll(selectedCat, search);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari produk..."
                  className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-1.5 text-sm"
                />
              </div>
              <button type="submit" className="rounded-xl bg-desa-700 px-3.5 py-1.5 text-xs font-semibold text-white">
                Cari
              </button>
            </form>
          </div>

          {loading ? (
            <LoadingState />
          ) : products.length === 0 ? (
            <EmptyState icon={ShoppingBag} title="Produk belum tersedia" description="Belum ada produk yang cocok." />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {products.map((prod) => (
                <div key={prod.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm flex flex-col">
                  <img
                    src={resolveAssetUrl(prod.foto || '/uploads/public/produk-default.svg')}
                    alt={prod.nama_produk}
                    className="w-full h-44 object-cover"
                  />
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-desa-700">{prod.nama_kategori}</span>
                      <h2 className="font-bold text-slate-900 mt-1 line-clamp-2">{prod.nama_produk}</h2>
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <span className="text-base font-extrabold text-desa-700">{formatRupiah(prod.harga)}</span>
                      <button
                        type="button"
                        onClick={() => setDetailProd(prod)}
                        className="rounded-lg bg-desa-50 text-desa-800 px-3 py-1.5 text-xs font-bold hover:bg-desa-100"
                      >
                        Detail &amp; Beli
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'produk-saya' && (
        <div className="space-y-3">
          {myProducts.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title="Anda belum menambahkan produk"
              description="Klik Tambah Produk untuk mulai mempromosikan produk UMKM Anda."
            />
          ) : (
            myProducts.map((prod) => (
              <div
                key={prod.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={resolveAssetUrl(prod.foto || '/uploads/public/produk-default.svg')}
                    alt={prod.nama_produk}
                    className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-200"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-desa-700">{prod.nama_kategori}</span>
                      <StatusBadge status={prod.status} />
                    </div>
                    <h3 className="font-bold text-slate-900">{prod.nama_produk}</h3>
                    <p className="text-sm font-bold text-desa-700">{formatRupiah(prod.harga)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => openEditModal(prod)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(prod.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-50 text-rose-700 px-3 py-1.5 text-xs font-semibold hover:bg-rose-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Hapus
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Modal Tambah / Edit Produk (Sesuai SOP: Nama Produk, Deskripsi, Harga, Kategori, Foto Produk) */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingProd ? 'Edit Produk UMKM' : 'Tambah Produk UMKM'}
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div>
            <label htmlFor="prod-nama" className="block text-sm font-semibold text-slate-800 mb-1">
              Nama Produk <span className="text-rose-600">*</span>
            </label>
            <input
              id="prod-nama"
              type="text"
              required
              minLength={3}
              value={form.nama_produk}
              onChange={(e) => setForm((p) => ({ ...p, nama_produk: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="prod-desk" className="block text-sm font-semibold text-slate-800 mb-1">
              Deskripsi <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="prod-desk"
              rows={3}
              required
              minLength={10}
              value={form.deskripsi}
              onChange={(e) => setForm((p) => ({ ...p, deskripsi: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-harga" className="block text-sm font-semibold text-slate-800 mb-1">
                Harga (Rp) <span className="text-rose-600">*</span>
              </label>
              <input
                id="prod-harga"
                type="number"
                min={0}
                required
                value={form.harga}
                onChange={(e) => setForm((p) => ({ ...p, harga: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="prod-cat" className="block text-sm font-semibold text-slate-800 mb-1">
                Kategori <span className="text-rose-600">*</span>
              </label>
              <select
                id="prod-cat"
                value={form.category_id}
                onChange={(e) => setForm((p) => ({ ...p, category_id: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.nama_kategori}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="prod-wa" className="block text-sm font-semibold text-slate-800 mb-1">
              Nomor Kontak / WhatsApp Penjual
            </label>
            <input
              id="prod-wa"
              type="tel"
              placeholder="Kosongkan jika sama dengan nomor HP akun Anda"
              value={form.kontak_penjual}
              onChange={(e) => setForm((p) => ({ ...p, kontak_penjual: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="prod-foto" className="block text-sm font-semibold text-slate-800 mb-1">
              Pilih Foto Produk (JPG / PNG / WEBP)
            </label>
            <input
              id="prod-foto"
              type="file"
              accept="image/*"
              onChange={(e) => setFoto(e.target.files?.[0] || null)}
              className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-desa-50 file:text-desa-800"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-desa-700 hover:bg-desa-800 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {submitting ? 'Menyimpan...' : 'SIMPAN PRODUK'}
          </button>
        </form>
      </Modal>

      {/* Modal Detail & Permintaan Pembelian */}
      <Modal isOpen={Boolean(detailProd)} onClose={() => setDetailProd(null)} title={detailProd?.nama_produk || 'Detail Produk'}>
        {detailProd && (
          <div className="space-y-4 text-sm">
            <img
              src={resolveAssetUrl(detailProd.foto || '/uploads/public/produk-default.svg')}
              alt={detailProd.nama_produk}
              className="w-full h-56 object-cover rounded-2xl border border-slate-200"
            />
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-desa-50 text-desa-800 text-xs font-bold">
                {detailProd.nama_kategori}
              </span>
              <span className="text-xl font-extrabold text-desa-700">{formatRupiah(detailProd.harga)}</span>
            </div>
            <p className="text-slate-600 whitespace-pre-line">{detailProd.deskripsi}</p>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">Penjual</p>
                <p className="font-bold text-slate-900">{detailProd.penjual_nama}</p>
                <p className="text-xs font-mono text-slate-600">{detailProd.kontak_penjual_aktif}</p>
              </div>
              <a
                href={getWhatsAppLink(
                  detailProd.kontak_penjual_aktif,
                  `Halo, saya ingin memesan "${detailProd.nama_produk}" di Market DesaDigital.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-desa-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-desa-800"
              >
                <MessageCircle className="w-4 h-4" />
                Hubungi Penjual (WhatsApp)
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

