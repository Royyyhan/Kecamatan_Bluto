import { useEffect, useState } from 'react';
import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { formatNumber } from '../../utils/formatters';
import { useToast } from '../../contexts/ToastContext';
import LoadingState from '../../components/LoadingState';
import Pagination from '../../components/Pagination';
import Modal from '../../components/Modal';

const KATEGORI_OPTIONS = ['Umum', 'Pendidikan', 'Pekerjaan', 'Jenis Kelamin', 'Usia', 'Status Kemajuan Desa'];

export default function AdminDemografiPage() {
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [kategoriFilter, setKategoriFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    kategori: 'Umum',
    nama_indikator: '',
    nilai: '',
    satuan: 'Jiwa',
    tahun: String(new Date().getFullYear()),
    keterangan: '',
  });
  const [saving, setSaving] = useState(false);

  const loadData = (p = page, kat = kategoriFilter, q = search) => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(p), limit: '15' });
    if (kat) params.set('kategori', kat);
    if (q.trim()) params.set('search', q.trim());

    api
      .get(`/admin/demografi?${params.toString()}`)
      .then((res) => {
        setRows(res.data?.data || []);
        setMeta(res.data?.meta || { page: 1, totalPages: 1 });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData(page, kategoriFilter, search);
  }, [page, kategoriFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      kategori: 'Umum',
      nama_indikator: '',
      nilai: '',
      satuan: 'Jiwa',
      tahun: '2026',
      keterangan: '',
    });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      kategori: item.kategori,
      nama_indikator: item.nama_indikator,
      nilai: String(item.nilai),
      satuan: item.satuan,
      tahun: String(item.tahun),
      keterangan: item.keterangan || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, is_demo: 0 };
      if (editing) {
        await api.put(`/admin/demografi/${editing.id}`, payload);
        showToast('Data demografi berhasil diperbarui.');
      } else {
        await api.post('/admin/demografi', payload);
        showToast('Data demografi baru berhasil ditambahkan.');
      }
      setModalOpen(false);
      loadData(page, kategoriFilter, search);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal menyimpan data demografi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Hapus indikator demografi ini?')) return;
    try {
      await api.delete(`/admin/demografi/${id}`);
      showToast('Data demografi berhasil dihapus.');
      loadData(page, kategoriFilter, search);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal menghapus data.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Data Demografi Desa</h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola statistik agregat penduduk, pendidikan, pekerjaan, luas wilayah, dan status kemajuan desa.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-desa-700 hover:bg-desa-800 px-4 py-2.5 text-sm font-semibold text-white self-start"
        >
          <Plus className="w-4 h-4" /> Tambah Indikator
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3 justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadData(1, kategoriFilter, search);
          }}
          className="flex gap-2 flex-1 max-w-md"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari indikator..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="rounded-xl bg-desa-700 px-4 py-2 text-sm font-semibold text-white">
            Cari
          </button>
        </form>

        <select
          aria-label="Filter kategori demografi"
          value={kategoriFilter}
          onChange={(e) => {
            setKategoriFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm"
        >
          <option value="">Semua Kategori</option>
          {KATEGORI_OPTIONS.map((k) => (
            <option key={k} value={k}>{k}</option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
        {loading ? (
          <LoadingState />
        ) : (
          <>
            <div tabIndex={0} role="region" aria-label="Tabel demografi" className="table-scroll-region">
              <table className="text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Tahun</th>
                    <th className="px-4 py-3 font-semibold">Kategori</th>
                    <th className="px-4 py-3 font-semibold">Indikator</th>
                    <th className="px-4 py-3 font-semibold">Nilai</th>
                    <th className="px-4 py-3 font-semibold">Satuan</th>
                    <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-slate-700">{r.tahun}</td>
                      <td className="px-4 py-3 text-xs font-semibold text-desa-700">{r.kategori}</td>
                      <th className="px-4 py-3 font-semibold text-slate-900">
                        {r.nama_indikator}
                        {r.is_demo === 1 && (
                          <span className="ml-2 text-[10px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                            Simulasi
                          </span>
                        )}
                      </th>
                      <td className="px-4 py-3 font-bold text-slate-900">{formatNumber(r.nilai)}</td>
                      <td className="px-4 py-3 text-slate-600">{r.satuan}</td>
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

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Data Demografi' : 'Tambah Data Demografi'}>
        <form onSubmit={handleSave} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ad-kat" className="block font-semibold text-slate-800 mb-1">Kategori</label>
              <select
                id="ad-kat"
                value={form.kategori}
                onChange={(e) => setForm((p) => ({ ...p, kategori: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white"
              >
                {KATEGORI_OPTIONS.map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ad-tahun" className="block font-semibold text-slate-800 mb-1">Tahun Data</label>
              <input
                id="ad-tahun"
                type="number"
                min={2000}
                max={2100}
                required
                value={form.tahun}
                onChange={(e) => setForm((p) => ({ ...p, tahun: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ad-nama" className="block font-semibold text-slate-800 mb-1">Nama Indikator</label>
            <input
              id="ad-nama"
              type="text"
              required
              value={form.nama_indikator}
              onChange={(e) => setForm((p) => ({ ...p, nama_indikator: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ad-nilai" className="block font-semibold text-slate-800 mb-1">Nilai</label>
              <input
                id="ad-nilai"
                type="number"
                step="0.01"
                min={0}
                required
                value={form.nilai}
                onChange={(e) => setForm((p) => ({ ...p, nilai: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="ad-satuan" className="block font-semibold text-slate-800 mb-1">Satuan</label>
              <input
                id="ad-satuan"
                type="text"
                required
                value={form.satuan}
                onChange={(e) => setForm((p) => ({ ...p, satuan: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ad-ket" className="block font-semibold text-slate-800 mb-1">Keterangan (Opsional)</label>
            <input
              id="ad-ket"
              type="text"
              value={form.keterangan}
              onChange={(e) => setForm((p) => ({ ...p, keterangan: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-desa-700 hover:bg-desa-800 py-2.5 font-semibold text-white disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Data Demografi'}
          </button>
        </form>
      </Modal>
    </div>
  );
}

