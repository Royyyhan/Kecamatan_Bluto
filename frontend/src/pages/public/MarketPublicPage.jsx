import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Search, ShoppingBag } from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { formatRupiah, getWhatsAppLink } from '../../utils/formatters';
import LoadingState from '../../components/LoadingState';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';

export default function MarketPublicPage() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCat, setSelectedCat] = useState('');
  const [search, setSearch] = useState('');
  const [activeProduct, setActiveProduct] = useState(null);

  useEffect(() => {
    api.get('/products/categories').then((res) => setCategories(res.data?.data || []));
  }, []);

  const loadProducts = (catSlug = selectedCat, query = search) => {
    setLoading(true);
    const params = new URLSearchParams({ limit: '24' });
    if (catSlug) params.set('kategori', catSlug);
    if (query.trim()) params.set('search', query.trim());

    api
      .get(`/products?${params.toString()}`)
      .then((res) => setProducts(res.data?.data || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProducts(selectedCat, '');
  }, [selectedCat]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-desa-700 inline-flex items-center gap-1.5">
            <ShoppingBag className="w-4 h-4" /> Etalase UMKM Desa
          </span>
          <h1 className="text-3xl font-extrabold text-slate-900 mt-1">Market DesaDigital</h1>
          <p className="text-sm text-slate-600 mt-1">
            Temukan produk lokal warga pada kategori Buku, Dapur, Elektronik, dan Fashion.
          </p>
        </div>
        <Link
          to="/user/market"
          className="inline-flex items-center justify-center rounded-xl bg-desa-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-desa-800"
        >
          Jual Produk Anda (Login Warga)
        </Link>
      </div>

      {/* Category Filter & Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-8 flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCat('')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              selectedCat === '' ? 'bg-desa-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Semua Kategori
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCat(cat.slug)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                selectedCat === cat.slug ? 'bg-desa-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat.nama_kategori}
            </button>
          ))}
        </div>

        <search>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadProducts(selectedCat, search);
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari produk UMKM..."
                className="w-full md:w-64 rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <button type="submit" className="rounded-xl bg-desa-700 px-4 py-2 text-sm font-semibold text-white">
              Cari
            </button>
          </form>
        </search>
      </div>

      {loading ? (
        <LoadingState message="Memuat produk UMKM..." />
      ) : products.length === 0 ? (
        <EmptyState title="Produk tidak ditemukan" description="Belum ada produk pada kategori atau kata kunci tersebut." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((prod) => (
            <div
              key={prod.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col"
            >
              <img
                src={resolveAssetUrl(prod.foto || '/uploads/public/produk-default.svg')}
                alt={prod.nama_produk}
                className="w-full h-44 object-cover"
              />
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-desa-700 bg-desa-50 px-2.5 py-0.5 rounded-full">
                    {prod.nama_kategori}
                  </span>
                  <h2 className="font-bold text-slate-900 mt-2 line-clamp-2">{prod.nama_produk}</h2>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{prod.deskripsi}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-base font-extrabold text-desa-700">{formatRupiah(prod.harga)}</span>
                  <button
                    type="button"
                    onClick={() => setActiveProduct(prod)}
                    className="rounded-lg bg-desa-50 text-desa-800 hover:bg-desa-100 px-3 py-1.5 text-xs font-bold"
                  >
                    Detail
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Detail Produk */}
      <Modal
        isOpen={Boolean(activeProduct)}
        onClose={() => setActiveProduct(null)}
        title={activeProduct?.nama_produk || 'Detail Produk'}
      >
        {activeProduct && (
          <div className="space-y-5">
            <img
              src={resolveAssetUrl(activeProduct.foto || '/uploads/public/produk-default.svg')}
              alt={activeProduct.nama_produk}
              className="w-full h-64 object-cover rounded-2xl border border-slate-200"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="px-3 py-1 rounded-full bg-desa-50 text-desa-800 text-xs font-bold uppercase">
                {activeProduct.nama_kategori}
              </span>
              <span className="text-2xl font-extrabold text-desa-700">{formatRupiah(activeProduct.harga)}</span>
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 mb-1">Deskripsi Produk</h2>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{activeProduct.deskripsi}</p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">Penjual / UMKM Warga</p>
                <p className="font-bold text-slate-900">{activeProduct.penjual_nama}</p>
                <p className="text-xs text-slate-600 font-mono">{activeProduct.kontak_penjual_aktif}</p>
              </div>
              <a
                href={getWhatsAppLink(
                  activeProduct.kontak_penjual_aktif,
                  `Halo, saya tertarik membeli produk "${activeProduct.nama_produk}" di Market DesaDigital.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-desa-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-desa-800"
              >
                <MessageCircle className="w-4 h-4" />
                Hubungi Penjual via WhatsApp
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

