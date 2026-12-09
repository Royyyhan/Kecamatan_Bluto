import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { MessageSquareWarning, Plus, Send } from 'lucide-react';
import api from '../../services/api';
import { formatDate } from '../../utils/formatters';
import { useToast } from '../../contexts/ToastContext';
import LoadingState from '../../components/LoadingState';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';

export default function UserEComplainPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const { showToast } = useToast();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailItem, setDetailItem] = useState(null);
  const openedComplaintRef = useRef('');
  const requestedComplaintId = searchParams.get('complaintId');

  const [judul, setJudul] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadComplaints = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    try {
      const res = await api.get('/complaints?limit=50');
      const nextComplaints = res.data?.data || [];
      setComplaints(nextComplaints);
      setDetailItem((current) => {
        if (!current) return current;
        const latest = nextComplaints.find((item) => item.id === current.id);
        return latest ? { ...current, ...latest } : current;
      });
    } catch {
      // Pertahankan data yang tampil dan coba lagi pada interval berikutnya.
    } finally {
      if (showLoader) setLoading(false);
    }
  };

  useEffect(() => {
    loadComplaints();
    const intervalId = window.setInterval(() => loadComplaints(false), 5000);
    return () => window.clearInterval(intervalId);
  }, []);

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
      .then((res) => setDetailItem(res.data?.data || null))
      .catch((err) => showToast(err.friendlyMessage || 'Gagal membuka pengaduan dari notifikasi.', 'error'));
  }, [loading, requestedComplaintId, location.key]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/complaints', { judul, keterangan });
      showToast('Pengaduan Anda berhasil dikirim ke pemerintah desa.');
      setModalOpen(false);
      setJudul('');
      setKeterangan('');
      loadComplaints();
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal mengirim pengaduan.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Layanan E-Complain</h1>
          <p className="text-sm text-slate-600 mt-1">
            Sampaikan pengaduan atau masukan terkait layanan maupun fasilitas desa secara langsung.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-desa-700 hover:bg-desa-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm self-start"
        >
          <Plus className="w-4 h-4" /> Buat Komplain
        </button>
      </div>

      {loading ? (
        <LoadingState message="Memuat riwayat pengaduan..." />
      ) : complaints.length === 0 ? (
        <EmptyState
          icon={MessageSquareWarning}
          title="Belum ada pengaduan"
          description="Anda belum pernah mengajukan pengaduan melalui E-Complain."
        />
      ) : (
        <div className="space-y-3">
          {complaints.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <StatusBadge status={item.status} />
                  <span className="text-xs text-slate-500">{formatDate(item.dibuat_pada, true)}</span>
                </div>
                <h2 className="font-bold text-slate-900 mt-1.5">{item.judul}</h2>
                <p className="text-sm text-slate-600 mt-1 line-clamp-2">{item.keterangan}</p>
                {item.tanggapan_admin && (
                  <p className="text-xs text-desa-900 bg-desa-50 border border-desa-200 rounded-lg px-3 py-1.5 mt-2">
                    <strong>Tanggapan Aparat:</strong> {item.tanggapan_admin}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(item)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0 self-start sm:self-center"
              >
                Detail
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Buat Komplain Baru">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="comp-judul" className="block text-sm font-semibold text-slate-800 mb-1">
              Judul Complain <span className="text-rose-600">*</span>
            </label>
            <input
              id="comp-judul"
              type="text"
              required
              minLength={4}
              placeholder="Contoh: Lampu penerangan jalan dusun padam"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="comp-ket" className="block text-sm font-semibold text-slate-800 mb-1">
              Keterangan <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="comp-ket"
              rows={4}
              required
              minLength={10}
              placeholder="Jelaskan detail keluhan atau saran Anda..."
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-desa-700 hover:bg-desa-800 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Mengirim...' : 'Kirim Komplain'}
          </button>
        </form>
      </Modal>

      <Modal isOpen={Boolean(detailItem)} onClose={() => setDetailItem(null)} title={detailItem?.judul || 'Detail Pengaduan'}>
        {detailItem && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">Dikirim: {formatDate(detailItem.dibuat_pada, true)}</span>
              <StatusBadge status={detailItem.status} />
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-slate-700 whitespace-pre-line">
              {detailItem.keterangan}
            </div>
            {detailItem.tanggapan_admin ? (
              <div className="rounded-xl bg-desa-50 border border-desa-200 p-4 text-desa-900">
                <p className="text-xs font-bold uppercase mb-1">Tanggapan Pemerintah Desa</p>
                <p className="whitespace-pre-line">{detailItem.tanggapan_admin}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">Belum ada tanggapan resmi dari aparat desa.</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

