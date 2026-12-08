import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Download, Eye, Paperclip, Search, Upload, X } from 'lucide-react';
import api from '../../services/api';
import { formatDate } from '../../utils/formatters';
import { useToast } from '../../contexts/ToastContext';
import LoadingState from '../../components/LoadingState';
import StatusBadge from '../../components/StatusBadge';
import Pagination from '../../components/Pagination';
import Modal from '../../components/Modal';

const STATUS_OPTIONS = ['Diajukan', 'Sedang Ditinjau', 'Perlu Perbaikan', 'Disetujui', 'Ditolak', 'Selesai'];

export default function AdminSuratPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [serviceTypes, setServiceTypes] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [detail, setDetail] = useState(null);
  const [newStatus, setNewStatus] = useState('Sedang Ditinjau');
  const [catatanAdmin, setCatatanAdmin] = useState('');
  const [docFiles, setDocFiles] = useState([]);
  const [docUploadMode, setDocUploadMode] = useState('append');
  const [saving, setSaving] = useState(false);
  const openedRequestRef = useRef('');
  const requestedApplicationId = searchParams.get('applicationId');

  useEffect(() => {
    api.get('/surat/types').then((res) => setServiceTypes(res.data?.data || []));
  }, []);

  const loadSurat = (p = page, st = statusFilter, tp = typeFilter, q = search, showLoader = true) => {
    if (showLoader) setLoading(true);
    const params = new URLSearchParams({ page: String(p), limit: '10' });
    if (st) params.set('status', st);
    if (tp) params.set('service_type_id', tp);
    if (q.trim()) params.set('search', q.trim());

    api
      .get(`/admin/surat?${params.toString()}`)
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
    loadSurat(page, statusFilter, typeFilter, search);
  }, [page, statusFilter, typeFilter]);

  useEffect(() => {
    const intervalId = window.setInterval(() => loadSurat(page, statusFilter, typeFilter, search, false), 5000);
    return () => window.clearInterval(intervalId);
  }, [page, statusFilter, typeFilter, search]);

  const openDetail = async (id) => {
    try {
      const res = await api.get(`/surat/${id}`);
      const d = res.data?.data;
      setDetail(d);
      setNewStatus(d.status);
      setCatatanAdmin(d.catatan_admin || '');
      setDocFiles([]);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal membuka detail surat.', 'error');
    }
  };

  useEffect(() => {
    const id = Number(requestedApplicationId);
    if (loading || !Number.isInteger(id) || id < 1) return;
    const openKey = `${id}:${location.key}`;
    if (openedRequestRef.current === openKey) return;
    openedRequestRef.current = openKey;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('applicationId');
    setSearchParams(nextParams, { replace: true });
    openDetail(id);
  }, [loading, requestedApplicationId, location.key]);

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!detail) return;
    setSaving(true);
    try {
      const res = await api.patch(`/admin/surat/${detail.id}/status`, {
        status: newStatus,
        catatan_admin: catatanAdmin,
      });
      showToast(res.data?.message || 'Status pengajuan surat berhasil diperbarui.');
      await openDetail(detail.id);
      loadSurat(page, statusFilter, typeFilter, search);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal memperbarui status.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectDocFiles = (e) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;
    setDocFiles((prev) => {
      const combined = [...prev, ...picked];
      if (combined.length > 10) {
        showToast('Maksimal 10 file dokumen per unggahan.', 'error');
        return combined.slice(0, 10);
      }
      return combined;
    });
    e.target.value = '';
  };

  const handleUploadDoc = async (e) => {
    e.preventDefault();
    if (!detail || docFiles.length === 0) return;
    setSaving(true);
    try {
      const fd = new FormData();
      docFiles.forEach((f) => fd.append('document', f));
      fd.append('mode', docUploadMode);
      const res = await api.post(`/admin/surat/${detail.id}/document`, fd);
      showToast(res.data?.message || 'Dokumen hasil surat berhasil diunggah & status diset Selesai.');
      await openDetail(detail.id);
      loadSurat(page, statusFilter, typeFilter, search);
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal mengunggah dokumen.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Manajemen E-Surat</h1>
        <p className="text-sm text-slate-600 mt-1">
          Verifikasi kelengkapan pengajuan surat warga, perbarui status, dan unggah dokumen hasil resmi.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row gap-3 justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadSurat(1, statusFilter, typeFilter, search);
          }}
          className="flex gap-2 flex-1"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor pengajuan, nama, atau NIK..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="rounded-xl bg-desa-700 px-4 py-2 text-sm font-semibold text-white">
            Cari
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter jenis surat"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm max-w-[220px]"
          >
            <option value="">Semua Jenis Surat</option>
            {serviceTypes.map((st) => (
              <option key={st.id} value={st.id}>{st.nama_layanan}</option>
            ))}
          </select>

          <select
            aria-label="Filter status surat"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Semua Status</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
        {loading ? (
          <LoadingState />
        ) : (
          <>
            <div tabIndex={0} role="region" aria-label="Tabel pengajuan E-Surat" className="table-scroll-region">
              <table className="text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Nomor</th>
                    <th className="px-4 py-3 font-semibold">Pemohon</th>
                    <th className="px-4 py-3 font-semibold">Jenis Layanan</th>
                    <th className="px-4 py-3 font-semibold">Urgensi</th>
                    <th className="px-4 py-3 font-semibold">Tanggal</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Diproses Oleh</th>
                    <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                        Belum ada pengajuan surat.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs font-bold text-desa-700">{r.nomor_pengajuan}</td>
                        <th className="px-4 py-3">
                          <span className="block font-semibold text-slate-900">{r.pemohon_nama}</span>
                          <span className="block text-xs text-slate-500 font-mono">{r.pemohon_nik}</span>
                        </th>
                        <td className="px-4 py-3 text-slate-700">{r.nama_layanan}</td>
                        <td className="px-4 py-3 text-xs font-semibold text-rose-700">{r.urgensi || 'Tidak mendesak'}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">{formatDate(r.submitted_at, true)}</td>
                        <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                        <td className="px-4 py-3 text-xs text-slate-600">{r.processed_by_nama || '-'}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openDetail(r.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-desa-50 text-desa-800 hover:bg-desa-100 px-3 py-1.5 text-xs font-semibold"
                          >
                            <Eye className="w-3.5 h-3.5" /> Proses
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

      {/* Modal Proses Surat */}
      <Modal
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={`Proses Surat ${detail?.nomor_pengajuan || ''}`}
        maxWidth="max-w-3xl"
      >
        {detail && (
          <div className="space-y-6 text-sm">
            {/* Identitas Pemohon */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-slate-500">Pemohon</p>
                <p className="font-bold text-slate-900">{detail.pemohon_nama}</p>
                <p className="text-xs font-mono text-slate-600">NIK: {detail.pemohon_nik}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Kontak &amp; Status Saat Ini</p>
                <p className="text-xs text-slate-700">HP: {detail.pemohon_no_hp}</p>
                <div className="mt-1"><StatusBadge status={detail.status} /></div>
                <p className="text-xs font-semibold text-rose-700 mt-1">Urgensi: {detail.urgensi || 'Tidak mendesak'}</p>
              </div>
              <div className="sm:col-span-2 text-xs text-slate-600">
                Terakhir diperbarui: {formatDate(detail.updated_at, true)} oleh{' '}
                <strong>{detail.processed_by_nama || 'Belum diproses'}</strong>
              </div>
            </div>

            {/* Data Formulir */}
            <div>
              <h2 className="font-bold text-slate-900 mb-2">Data Formulir ({detail.nama_layanan})</h2>
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                {Object.entries(detail.form_data || {}).map(([k, v]) => (
                  <div key={k} className="px-4 py-2 flex flex-col sm:flex-row sm:justify-between gap-1">
                    <span className="text-xs font-semibold uppercase text-slate-500">{k.replace(/_/g, ' ')}</span>
                    <span className="font-medium text-slate-900">{String(v || '-')}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* File Lampiran / Hasil */}
            {detail.draft_document_available && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-emerald-900">Draf PDF dari template surat resmi</p>
                  <p className="text-xs text-emerald-800 mt-1">Periksa isian, lalu cetak untuk ditandatangani Kepala Desa. Draf ini belum menjadi dokumen final untuk warga.</p>
                </div>
                <a
                  href={`${apiBase}/admin/surat/${detail.id}/draft-pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  <Download className="w-4 h-4" /> Unduh draf PDF
                </a>
              </div>
            )}
            {detail.status === 'Disetujui' && !detail.draft_document_available && !detail.template_available && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                Template resmi untuk jenis layanan ini belum tersedia di sistem. Petugas dapat mengunggah dokumen hasil setelah menyiapkannya.
              </div>
            )}
            {(detail.lampiran_files?.length > 0 || detail.document_files?.length > 0) && (
              <div className="space-y-3">
                {detail.lampiran_files?.length > 0 && (
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-500 mb-2">
                      Lampiran Pemohon ({detail.lampiran_files.length} file)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {detail.lampiran_files.map((f) => (
                        <a
                          key={f.index}
                          href={`${apiBase}/surat/${detail.id}/files/lampiran?index=${f.index}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Download className="w-4 h-4 shrink-0" />
                          <span className="max-w-[220px] truncate">{f.originalName}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {detail.document_files?.length > 0 && (
                  <div>
                    <p className="text-xs font-bold uppercase text-desa-700 mb-2">
                      Dokumen Hasil Saat Ini ({detail.document_files.length} file)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {detail.document_files.map((f) => (
                        <a
                          key={f.index}
                          href={`${apiBase}/surat/${detail.id}/files/document?index=${f.index}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-xl bg-desa-50 text-desa-800 border border-desa-200 px-3.5 py-2 text-xs font-semibold"
                        >
                          <Download className="w-4 h-4 shrink-0" />
                          <span className="max-w-[220px] truncate">{f.originalName}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Form Update Status */}
            <form onSubmit={handleUpdateStatus} className="rounded-2xl border border-slate-200 p-4 space-y-3">
              <h3 className="font-bold text-slate-900">Perbarui Status &amp; Catatan Aparat</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adm-s-status" className="block text-xs font-semibold text-slate-700 mb-1">Status Pengajuan</label>
                  <select
                    id="adm-s-status"
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="adm-s-catatan" className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan Aparatur{['Perlu Perbaikan', 'Ditolak'].includes(newStatus) && <span className="text-rose-600"> *</span>}
                </label>
                <textarea
                  id="adm-s-catatan"
                  rows={2}
                  required={['Perlu Perbaikan', 'Ditolak'].includes(newStatus)}
                  value={catatanAdmin}
                  onChange={(e) => setCatatanAdmin(e.target.value)}
                  placeholder={['Perlu Perbaikan', 'Ditolak'].includes(newStatus) ? 'Wajib: jelaskan alasan kepada warga...' : 'Tuliskan catatan untuk warga...'}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-desa-700 hover:bg-desa-800 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : 'Simpan Status Pengajuan'}
              </button>
            </form>

            {/* Form Unggah Dokumen Hasil Layanan */}
            <form onSubmit={handleUploadDoc} className="rounded-2xl border border-desa-200 bg-desa-50/50 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="font-bold text-desa-900">Unggah Dokumen Hasil Pelayanan (Bisa &gt; 1 File PDF/Gambar)</h3>
                {detail.document_files?.length > 0 && (
                  <select
                    aria-label="Mode unggah dokumen"
                    value={docUploadMode}
                    onChange={(e) => setDocUploadMode(e.target.value)}
                    className="rounded-lg border border-desa-300 bg-white px-2.5 py-1 text-xs font-semibold text-desa-900"
                  >
                    <option value="append">Tambahkan ke dokumen yang ada</option>
                    <option value="replace">Ganti seluruh dokumen sebelumnya</option>
                  </select>
                )}
              </div>
              <input
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={handleSelectDocFiles}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:font-semibold file:bg-desa-700 file:text-white"
              />
              {docFiles.length > 0 && (
                <ul className="space-y-1.5">
                  {docFiles.map((f, idx) => (
                    <li
                      key={`${idx}-${f.name}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white border border-desa-200 px-3 py-1.5 text-xs"
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Paperclip className="w-3.5 h-3.5 text-desa-700 shrink-0" />
                        <span className="truncate font-medium text-slate-800">{f.name}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setDocFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-rose-600 hover:text-rose-800 p-0.5"
                        aria-label={`Hapus ${f.name}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="submit"
                disabled={docFiles.length === 0 || saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" /> Unggah {docFiles.length > 0 ? `${docFiles.length} File ` : ''}&amp; Tandai Selesai
              </button>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}

