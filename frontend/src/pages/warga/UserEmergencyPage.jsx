import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { AlertTriangle, MapPin, Plus, Send } from 'lucide-react';
import api from '../../services/api';
import { formatDate } from '../../utils/formatters';
import { useToast } from '../../contexts/ToastContext';
import LoadingState from '../../components/LoadingState';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';

const JENIS_KEJADIAN = [
  'Layanan Keamanan dan Ketertiban Masyarakat',
  'Kebakaran / Keadaan Bahaya',
  'Bencana Alam / Banjir / Longsor',
  'Kecelakaan Lalu Lintas',
  'Kedaruratan Kesehatan Warga',
  'Lainnya',
];

export default function UserEmergencyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const { showToast } = useToast();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailItem, setDetailItem] = useState(null);
  const openedReportRef = useRef('');
  const requestedReportId = searchParams.get('reportId');

  const [form, setForm] = useState({
    jenis_kejadian: JENIS_KEJADIAN[0],
    judul: '',
    lokasi: '',
    deskripsi: '',
  });
  const [foto, setFoto] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadReports = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    try {
      const res = await api.get('/emergency?limit=50');
      const nextReports = res.data?.data || [];
      setReports(nextReports);
      setDetailItem((current) => {
        if (!current) return current;
        const latest = nextReports.find((item) => item.id === current.id);
        return latest ? { ...current, ...latest } : current;
      });
    } catch {
      // Pertahankan data yang sudah tampil; pembaruan akan dicoba lagi.
    } finally {
      if (showLoader) setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
    const intervalId = window.setInterval(() => loadReports(false), 5000);
    return () => window.clearInterval(intervalId);
  }, []);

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
      .then((res) => setDetailItem(res.data?.data || null))
      .catch((err) => showToast(err.friendlyMessage || 'Gagal membuka laporan dari notifikasi.', 'error'));
  }, [loading, requestedReportId, location.key]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('jenis_kejadian', form.jenis_kejadian);
      fd.append('judul', form.judul);
      fd.append('lokasi', form.lokasi);
      fd.append('deskripsi', form.deskripsi);
      if (foto) fd.append('foto', foto);

      await api.post('/emergency', fd);
      showToast('Laporan emergency berhasil dikirim ke aparat desa.');
      setModalOpen(false);
      setForm({ jenis_kejadian: JENIS_KEJADIAN[0], judul: '', lokasi: '', deskripsi: '' });
      setFoto(null);
      loadReports();
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal mengirim laporan emergency.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Layanan Emergency</h1>
          <p className="text-sm text-slate-600 mt-1">
            Laporkan kejadian darurat di lingkungan desa agar segera ditindaklanjuti perangkat desa.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm self-start"
        >
          <Plus className="w-4 h-4" /> Buat Laporan Emergency
        </button>
      </div>

      {loading ? (
        <LoadingState message="Memuat laporan emergency..." />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="Belum ada laporan emergency"
          description="Anda belum pernah mengirim laporan darurat."
        />
      ) : (
        <div className="space-y-3">
          {reports.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full">
                    {item.jenis_kejadian}
                  </span>
                  <StatusBadge status={item.status} />
                </div>
                <h2 className="font-bold text-slate-900 mt-1.5">{item.judul}</h2>
                <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" /> {item.lokasi} &bull; {formatDate(item.dibuat_pada, true)}
                </p>
                {item.catatan_admin && (
                  <p className="text-xs text-desa-900 bg-desa-50 border border-desa-200 rounded-lg px-3 py-1.5 mt-2">
                    <strong>Tindak Lanjut Aparat:</strong> {item.catatan_admin}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(item)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 self-start sm:self-center"
              >
                Lihat Detail
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Modal Tambah Laporan */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Buat Laporan Emergency">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="em-jenis" className="block text-sm font-semibold text-slate-800 mb-1">
              Jenis Kejadian <span className="text-rose-600">*</span>
            </label>
            <select
              id="em-jenis"
              value={form.jenis_kejadian}
              onChange={(e) => setForm((p) => ({ ...p, jenis_kejadian: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm bg-white"
            >
              {JENIS_KEJADIAN.map((j) => (
                <option key={j} value={j}>{j}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="em-judul" className="block text-sm font-semibold text-slate-800 mb-1">
              Judul Kejadian <span className="text-rose-600">*</span>
            </label>
            <input
              id="em-judul"
              type="text"
              required
              minLength={4}
              placeholder="Contoh: Pohon tumbang menutup jalan dusun"
              value={form.judul}
              onChange={(e) => setForm((p) => ({ ...p, judul: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="em-lokasi" className="block text-sm font-semibold text-slate-800 mb-1">
              Lokasi Kejadian <span className="text-rose-600">*</span>
            </label>
            <input
              id="em-lokasi"
              type="text"
              required
              minLength={4}
              placeholder="Contoh: Jl. Dusun Krajan RT 02 RW 01"
              value={form.lokasi}
              onChange={(e) => setForm((p) => ({ ...p, lokasi: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="em-desk" className="block text-sm font-semibold text-slate-800 mb-1">
              Deskripsi Kejadian <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="em-desk"
              rows={4}
              required
              minLength={10}
              placeholder="Jelaskan kondisi dan bantuan yang dibutuhkan..."
              value={form.deskripsi}
              onChange={(e) => setForm((p) => ({ ...p, deskripsi: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="em-foto" className="block text-sm font-semibold text-slate-800 mb-1">
              Foto Kejadian (Opsional — JPG/PNG/WEBP, maks. 5MB)
            </label>
            <input
              id="em-foto"
              type="file"
              accept="image/*"
              onChange={(e) => setFoto(e.target.files?.[0] || null)}
              className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-rose-50 file:text-rose-700"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Mengirim Laporan...' : 'Kirim Laporan'}
          </button>
        </form>
      </Modal>

      {/* Modal Detail Emergency */}
      <Modal isOpen={Boolean(detailItem)} onClose={() => setDetailItem(null)} title={detailItem?.judul || 'Detail Laporan'}>
        {detailItem && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-rose-700">{detailItem.jenis_kejadian}</span>
              <StatusBadge status={detailItem.status} />
            </div>
            <p className="text-slate-500 text-xs">
              Lokasi: <strong className="text-slate-800">{detailItem.lokasi}</strong> &bull; {formatDate(detailItem.dibuat_pada, true)}
            </p>
            <p className="text-slate-700 whitespace-pre-line">{detailItem.deskripsi}</p>
            {detailItem.foto && (
              <img
                src={`${apiBase}/emergency/${detailItem.id}/foto`}
                alt="Foto Kejadian Emergency"
                className="w-full max-h-72 object-cover rounded-2xl border border-slate-200"
              />
            )}
            {detailItem.catatan_admin && (
              <div className="rounded-xl bg-desa-50 border border-desa-200 p-3 text-desa-900">
                <p className="text-xs font-bold uppercase">Catatan Tindak Lanjut Aparat</p>
                <p className="mt-1">{detailItem.catatan_admin}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

