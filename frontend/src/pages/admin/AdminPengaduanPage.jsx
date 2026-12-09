import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Eye, Search } from 'lucide-react';
import api from '../../services/api';
import { formatDate } from '../../utils/formatters';
import { useToast } from '../../contexts/ToastContext';
import LoadingState from '../../components/LoadingState';
import StatusBadge from '../../components/StatusBadge';
import Pagination from '../../components/Pagination';
import Modal from '../../components/Modal';

export default function AdminPengaduanPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [detail, setDetail] = useState(null);
  const [statusVal, setStatusVal] = useState('Baru');
  const [tanggapan, setTanggapan] = useState('');
  const [saving, setSaving] = useState(false);
  const openedComplaintRef = useRef('');
  const requestedComplaintId = searchParams.get('complaintId');

  const loadData = (p = page, st = statusFilter, q = search, showLoader = true) => {
    if (showLoader) setLoading(true);
    const params = new URLSearchParams({ page: String(p), limit: '10' });
    if (st) params.set('status', st);
    if (q.trim()) params.set('search', q.trim());

    api
      .get(`/admin/complaints?${params.toString()}`)
      .then((res) => {
        const nextRows = res.data?.data || [];
        setRows(nextRows);
        setMeta(res.data?.meta || { page: 1, totalPages: 1 });
        setDetail((current) => {
          if (!current) return current;
          const latest = nextRows.find((row) => row.id === current.id);
          return latest ? { ...current, ...latest } : current;
        });
      })
      .finally(() => { if (showLoader) setLoading(false); });
  };

  useEffect(() => {
    loadData(page, statusFilter, search);
  }, [page, statusFilter]);

  useEffect(() => {
    const intervalId = window.setInterval(() => loadData(page, statusFilter, search, false), 5000);
    return () => window.clearInterval(intervalId);
  }, [page, statusFilter, search]);

  const openDetail = (item) => {
    setDetail(item);
    setStatusVal(item.status);
    setTanggapan(item.tanggapan_admin || '');
  };

  useEffect(() => {
    const id = Number(requestedComplaintId);
    if (loading || !Number.isInteger(id) || id < 1) return;
    const openKey = `${id}:${location.key}`;
    if (openedComplaintRef.current === openKey) return;
    openedComplaintRef.current = openKey;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('complaintId');
    setSearchParams(nextParams, { replace: true });
    api.get(`/complaints/${id}`)
      .then((res) => openDetail(res.data?.data))
      .catch((err) => showToast(err.friendlyMessage || 'Gagal membuka pengaduan dari notifikasi.', 'error'));
  }, [loading, requestedComplaintId, location.key]);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/admin/complaints/${detail.id}/status`, {
        status: statusVal,
        tanggapan_admin: tanggapan,
      });
      showToast('Pengaduan berhasil ditindaklanjuti.');
      setDetail(null);
      loadData(page, statusFilter, search);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal memperbarui pengaduan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Manajemen Pengaduan (E-Complain)</h1>
        <p className="text-sm text-slate-600 mt-1">
          Tinjau pengaduan masyarakat, ubah status penyelesaian, dan berikan tanggapan resmi desa.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3 justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadData(1, statusFilter, search);
          }}
          className="flex gap-2 flex-1 max-w-md"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul pengaduan atau nama pelapor..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="rounded-xl bg-desa-700 px-4 py-2 text-sm font-semibold text-white">
            Cari
          </button>
        </form>

        <select
          aria-label="Filter status pengaduan"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm"
        >
          <option value="">Semua Status</option>
          <option value="Baru">Baru</option>
          <option value="Sedang Diproses">Sedang Diproses</option>
          <option value="Selesai">Selesai</option>
          <option value="Ditolak">Ditolak</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
        {loading ? (
          <LoadingState />
        ) : (
          <>
            <div tabIndex={0} role="region" aria-label="Tabel pengaduan warga" className="table-scroll-region">
              <table className="text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Judul Pengaduan</th>
                    <th className="px-4 py-3 font-semibold">Pengirim</th>
                    <th className="px-4 py-3 font-semibold">Tanggal</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        Belum ada pengaduan warga.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <th className="px-4 py-3">
                          <span className="block font-semibold text-slate-900">{r.judul}</span>
                          <span className="block text-xs text-slate-500 font-normal line-clamp-1">{r.keterangan}</span>
                        </th>
                        <td className="px-4 py-3">
                          <span className="block font-medium text-slate-900">{r.pelapor_nama}</span>
                          <span className="block text-xs text-slate-500 font-mono">{r.pelapor_nik}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{formatDate(r.dibuat_pada, true)}</td>
                        <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openDetail(r)}
                            className="inline-flex items-center gap-1 rounded-lg bg-desa-50 text-desa-800 px-3 py-1.5 text-xs font-semibold hover:bg-desa-100"
                          >
                            <Eye className="w-3.5 h-3.5" /> Tanggapi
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

      <Modal isOpen={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.judul || 'Detail Pengaduan'}>
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Identitas Pengirim</p>
              <p className="font-bold text-slate-900">{detail.pelapor_nama}</p>
              <p className="text-xs text-slate-600 font-mono">NIK: {detail.pelapor_nik} &bull; HP: {detail.pelapor_no_hp}</p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 text-slate-700 whitespace-pre-line">
              {detail.keterangan}
            </div>

            <form onSubmit={handleUpdate} className="space-y-3 pt-2">
              <div>
                <label htmlFor="adm-c-status" className="block text-xs font-semibold text-slate-700 mb-1">Status Pengaduan</label>
                <select
                  id="adm-c-status"
                  value={statusVal}
                  onChange={(e) => setStatusVal(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="Baru">Baru</option>
                  <option value="Sedang Diproses">Sedang Diproses</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Ditolak">Ditolak</option>
                </select>
              </div>
              <div>
                <label htmlFor="adm-c-tanggapan" className="block text-xs font-semibold text-slate-700 mb-1">Tanggapan Resmi Aparat</label>
                <textarea
                  id="adm-c-tanggapan"
                  rows={3}
                  value={tanggapan}
                  onChange={(e) => setTanggapan(e.target.value)}
                  placeholder="Berikan tanggapan atau tindak lanjut untuk warga..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-desa-700 hover:bg-desa-800 py-2.5 font-semibold text-white disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : 'Simpan Tanggapan'}
              </button>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}

