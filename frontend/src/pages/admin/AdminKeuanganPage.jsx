import { useEffect, useState } from 'react';
import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { formatRupiah } from '../../utils/formatters';
import { useToast } from '../../contexts/ToastContext';
import LoadingState from '../../components/LoadingState';
import StatusBadge from '../../components/StatusBadge';
import Pagination from '../../components/Pagination';
import Modal from '../../components/Modal';

export default function AdminKeuanganPage() {
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [jenisFilter, setJenisFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    tahun_anggaran: '2026',
    jenis_anggaran: 'pendapatan',
    kategori: '',
    deskripsi: '',
    jumlah_anggaran: '',
    jumlah_realisasi: '',
    status_publikasi: 'published',
  });
  const [saving, setSaving] = useState(false);

  const loadData = (p = page, j = jenisFilter, q = search) => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(p), limit: '15' });
    if (j) params.set('jenis_anggaran', j);
    if (q.trim()) params.set('search', q.trim());

    api
      .get(`/admin/keuangan?${params.toString()}`)
      .then((res) => {
        setRows(res.data?.data || []);
        setMeta(res.data?.meta || { page: 1, totalPages: 1 });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData(page, jenisFilter, search);
  }, [page, jenisFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      tahun_anggaran: '2026',
      jenis_anggaran: 'pendapatan',
      kategori: '',
      deskripsi: '',
      jumlah_anggaran: '',
      jumlah_realisasi: '',
      status_publikasi: 'published',
    });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      tahun_anggaran: String(item.tahun_anggaran),
      jenis_anggaran: item.jenis_anggaran,
      kategori: item.kategori,
      deskripsi: item.deskripsi,
      jumlah_anggaran: String(item.jumlah_anggaran),
      jumlah_realisasi: String(item.jumlah_realisasi),
      status_publikasi: item.status_publikasi,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, is_demo: 0 };
      if (editing) {
        await api.put(`/admin/keuangan/${editing.id}`, payload);
        showToast('Pos anggaran APBDes berhasil diperbarui.');
      } else {
        await api.post('/admin/keuangan', payload);
        showToast('Pos anggaran APBDes baru berhasil ditambahkan.');
      }
      setModalOpen(false);
      loadData(page, jenisFilter, search);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal menyimpan anggaran.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Hapus data anggaran ini?')) return;
    try {
      await api.delete(`/admin/keuangan/${id}`);
      showToast('Data anggaran berhasil dihapus.');
      loadData(page, jenisFilter, search);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal menghapus data anggaran.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Manajemen Keuangan Desa (APBDes)</h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola anggaran dan realisasi pendapatan, belanja, dan pembiayaan desa yang dipublikasikan ke warga.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-desa-700 hover:bg-desa-800 px-4 py-2.5 text-sm font-semibold text-white self-start"
        >
          <Plus className="w-4 h-4" /> Tambah Pos Anggaran
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3 justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadData(1, jenisFilter, search);
          }}
          className="flex gap-2 flex-1 max-w-md"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari pos anggaran..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="rounded-xl bg-desa-700 px-4 py-2 text-sm font-semibold text-white">
            Cari
          </button>
        </form>

        <select
          aria-label="Filter jenis anggaran"
          value={jenisFilter}
          onChange={(e) => {
            setJenisFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm"
        >
          <option value="">Semua Jenis</option>
          <option value="pendapatan">Pendapatan</option>
          <option value="belanja">Belanja</option>
          <option value="pembiayaan">Pembiayaan</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
        {loading ? (
          <LoadingState />
        ) : (
          <>
            <div tabIndex={0} role="region" aria-label="Tabel APBDes" className="table-scroll-region">
              <table className="text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Tahun</th>
                    <th className="px-4 py-3 font-semibold">Jenis</th>
                    <th className="px-4 py-3 font-semibold">Kategori &amp; Deskripsi</th>
                    <th className="px-4 py-3 font-semibold text-right">Anggaran</th>
                    <th className="px-4 py-3 font-semibold text-right">Realisasi</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold">{r.tahun_anggaran}</td>
                      <td className="px-4 py-3 uppercase text-xs font-bold text-desa-700">{r.jenis_anggaran}</td>
                      <th className="px-4 py-3">
                        <span className="block font-semibold text-slate-900">{r.kategori}</span>
                        <span className="block text-xs text-slate-500 font-normal">{r.deskripsi}</span>
                      </th>
                      <td className="px-4 py-3 text-right font-medium">{formatRupiah(r.jumlah_anggaran)}</td>
                      <td className="px-4 py-3 text-right font-bold text-desa-700">{formatRupiah(r.jumlah_realisasi)}</td>
                      <td className="px-4 py-3"><StatusBadge status={r.status_publikasi} /></td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => openEdit(r)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-50 text-rose-700 px-2.5 py-1 text-xs font-semibold hover:bg-rose-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />
          </>
        )}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Pos Anggaran' : 'Tambah Pos Anggaran'}>
        <form onSubmit={handleSave} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="ak-tahun" className="block font-semibold text-slate-800 mb-1">Tahun</label>
              <input
                id="ak-tahun"
                type="number"
                required
                value={form.tahun_anggaran}
                onChange={(e) => setForm((p) => ({ ...p, tahun_anggaran: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="ak-jenis" className="block font-semibold text-slate-800 mb-1">Jenis</label>
              <select
                id="ak-jenis"
                value={form.jenis_anggaran}
                onChange={(e) => setForm((p) => ({ ...p, jenis_anggaran: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="pendapatan">Pendapatan</option>
                <option value="belanja">Belanja</option>
                <option value="pembiayaan">Pembiayaan</option>
              </select>
            </div>
            <div>
              <label htmlFor="ak-pub" className="block font-semibold text-slate-800 mb-1">Publikasi</label>
              <select
                id="ak-pub"
                value={form.status_publikasi}
                onChange={(e) => setForm((p) => ({ ...p, status_publikasi: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ak-kat" className="block font-semibold text-slate-800 mb-1">Kategori / Bidang</label>
            <input
              id="ak-kat"
              type="text"
              required
              placeholder="Contoh: Dana Desa (DD) / Pelaksanaan Pembangunan Desa"
              value={form.kategori}
              onChange={(e) => setForm((p) => ({ ...p, kategori: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div>
            <label htmlFor="ak-desk" className="block font-semibold text-slate-800 mb-1">Deskripsi</label>
            <input
              id="ak-desk"
              type="text"
              required
              value={form.deskripsi}
              onChange={(e) => setForm((p) => ({ ...p, deskripsi: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ak-angg" className="block font-semibold text-slate-800 mb-1">Jumlah Anggaran (Rp)</label>
              <input
                id="ak-angg"
                type="number"
                min={0}
                required
                value={form.jumlah_anggaran}
                onChange={(e) => setForm((p) => ({ ...p, jumlah_anggaran: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="ak-real" className="block font-semibold text-slate-800 mb-1">Jumlah Realisasi (Rp)</label>
              <input
                id="ak-real"
                type="number"
                min={0}
                required
                value={form.jumlah_realisasi}
                onChange={(e) => setForm((p) => ({ ...p, jumlah_realisasi: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-desa-700 hover:bg-desa-800 py-2.5 font-semibold text-white disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Anggaran'}
          </button>
        </form>
      </Modal>
    </div>
  );
}

