import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Eye, MapPin, Search } from 'lucide-react';
import api from '../../services/api';
import { formatDate } from '../../utils/formatters';
import { useToast } from '../../contexts/ToastContext';
import LoadingState from '../../components/LoadingState';
import StatusBadge from '../../components/StatusBadge';
import Pagination from '../../components/Pagination';
import Modal from '../../components/Modal';

export default function AdminEmergencyPage() {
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
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);
  const openedReportRef = useRef('');
  const requestedReportId = searchParams.get('reportId');

  const loadData = (p = page, st = statusFilter, q = search, showLoader = true) => {
    if (showLoader) setLoading(true);
    const params = new URLSearchParams({ page: String(p), limit: '10' });
    if (st) params.set('status', st);
    if (q.trim()) params.set('search', q.trim());
    api
      .get(`/admin/emergency?${params.toString()}`)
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
    setCatatan(item.catatan_admin || '');
  };

  useEffect(() => {
    const id = Number(requestedReportId);
    if (loading || !Number.isInteger(id) || id < 1) return;
    const openKey = `${id}:${location.key}`;
    if (openedReportRef.current === openKey) return;
    openedReportRef.current = openKey;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('reportId');
    setSearchParams(nextParams, { replace: true });
    api.get(`/emergency/${id}`)
      .then((res) => openDetail(res.data?.data))
      .catch((err) => showToast(err.friendlyMessage || 'Gagal membuka laporan dari notifikasi.', 'error'));
  }, [loading, requestedReportId, location.key]);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/admin/emergency/${detail.id}/status`, {
        status: statusVal,
        catatan_admin: catatan,
      });
      showToast('Status laporan emergency diperbarui.');
      setDetail(null);
      loadData(page, statusFilter, search);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal memperbarui status.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Manajemen Emergency</h1>
        <p className="text-sm text-slate-600 mt-1">
          Pantau laporan kejadian darurat dari warga dan berikan catatan tindak lanjut lapangan.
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
              placeholder="Cari judul, lokasi, atau pelapor..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="rounded-xl bg-desa-700 px-4 py-2 text-sm font-semibold text-white">
            Cari
          </button>
        </form>

        <select
          aria-label="Filter status emergency"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm"
        >
          <option value="">Semua Status</option>
          <option value="Baru">Baru</option>
          <option value="Diproses">Diproses</option>
          <option value="Selesai">Selesai</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
        {loading ? (
          <LoadingState />
        ) : (
          <>
            <div tabIndex={0} role="region" aria-label="Tabel laporan emergency" className="table-scroll-region">
              <table className="text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Kejadian</th>
                    <th className="px-4 py-3 font-semibold">Pelapor</th>
                    <th className="px-4 py-3 font-semibold">Lokasi</th>
                    <th className="px-4 py-3 font-semibold">Waktu</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        Belum ada laporan emergency.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <th className="px-4 py-3">
                          <span className="block font-semibold text-slate-900">{r.judul}</span>
                          <span className="block text-xs text-rose-700 font-normal">{r.jenis_kejadian}</span>
                        </th>
                        <td className="px-4 py-3">
                          <span className="block font-medium text-slate-900">{r.pelapor_nama}</span>
                          <span className="block text-xs text-slate-500">{r.pelapor_no_hp}</span>
                        </td>
                        <td className="px-4 py-3 text-slate-600 text-xs max-w-xs">{r.lokasi}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">{formatDate(r.dibuat_pada, true)}</td>
                        <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openDetail(r)}
                            className="inline-flex items-center gap-1 rounded-lg bg-desa-50 text-desa-800 px-3 py-1.5 text-xs font-semibold hover:bg-desa-100"
                          >
                            <Eye className="w-3.5 h-3.5" /> Tindak Lanjuti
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

      <Modal isOpen={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.judul || 'Detail Emergency'}>
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1">
              <p className="font-bold text-slate-900">{detail.pelapor_nama} ({detail.pelapor_no_hp})</p>
              <p className="text-xs text-slate-600 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> {detail.lokasi}
              </p>
              <p className="text-xs text-rose-700 font-semibold">{detail.jenis_kejadian}</p>
            </div>

            <p className="text-slate-700 whitespace-pre-line">{detail.deskripsi}</p>

            {detail.foto && (
              <img
                src={`${apiBase}/emergency/${detail.id}/foto`}
                alt="Bukti foto kejadian"
                className="w-full max-h-72 object-cover rounded-2xl border border-slate-200"
              />
            )}

            <form onSubmit={handleUpdate} className="pt-4 border-t border-slate-100 space-y-3">
              <div>
                <label htmlFor="adm-em-status" className="block text-xs font-semibold text-slate-700 mb-1">Status Penanganan</label>
                <select
                  id="adm-em-status"
                  value={statusVal}
                  onChange={(e) => setStatusVal(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="Baru">Baru</option>
                  <option value="Diproses">Diproses</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </div>
              <div>
                <label htmlFor="adm-em-catatan" className="block text-xs font-semibold text-slate-700 mb-1">Catatan Tindak Lanjut</label>
                <textarea
                  id="adm-em-catatan"
                  rows={3}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Tuliskan tindakan yang telah dilakukan aparat..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-desa-700 hover:bg-desa-800 py-2.5 font-semibold text-white disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : 'Simpan Tindak Lanjut'}
              </button>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}

