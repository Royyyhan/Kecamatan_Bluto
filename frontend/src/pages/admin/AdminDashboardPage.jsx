import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Download, FileText, MessageSquareWarning, Printer, RefreshCw } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../../services/api';
import { formatDate } from '../../utils/formatters';
import StatusBadge from '../../components/StatusBadge';
import LoadingState from '../../components/LoadingState';

const PANELS = [
  { key: 'latestSurat', title: 'Pengajuan E-Surat terbaru', to: '/admin/surat', count: 'total_surat', icon: FileText, name: (row) => row.nama_layanan, detail: (row) => `${row.pemohon_nama} · ${row.nomor_pengajuan}` },
  { key: 'latestEmergency', title: 'Laporan Emergensi terbaru', to: '/admin/emergency', count: 'total_emergency', icon: AlertTriangle, name: (row) => row.judul, detail: (row) => `${row.pelapor_nama} · ${row.lokasi}` },
  { key: 'latestComplaints', title: 'E-Complain terbaru', to: '/admin/pengaduan', count: 'total_complaints', icon: MessageSquareWarning, name: (row) => row.judul, detail: (row) => row.pelapor_nama },
];

function localDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function csvCell(value) {
  let text = String(value ?? '');
  if (/^[\s]*[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function downloadCsv(rows, from, to) {
  const headers = ['Layanan', 'Urgensi', 'Nomor', 'Nama Warga', 'NIK', 'Rincian', 'Status', 'Tanggal'];
  const body = rows.map((row) => [row.layanan, row.urgensi || '-', row.nomor, row.warga, row.nik, row.rincian, row.status, formatDate(row.tanggal, true)]);
  const csv = `\uFEFF${[headers, ...body].map((row) => row.map(csvCell).join(';')).join('\r\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `laporan-layanan-${from || 'awal'}-${to || 'sekarang'}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function StatusChart({ title, rows }) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <h2 className="font-bold text-slate-900">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-500 py-8 text-center">Belum ada data pada rentang tanggal ini.</p>
      ) : (
        <div className="h-64 mt-3">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 8, left: -20, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="status" tick={{ fontSize: 10 }} interval={0} angle={-12} height={48} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="jumlah" name="Jumlah" fill="#047857" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export default function AdminDashboardPage() {
  const today = localDate(new Date());
  const monthStart = `${today.slice(0, 7)}-01`;
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [data, setData] = useState(null);
  const [reportRows, setReportRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async (start = from, end = to, showLoader = true) => {
    if (showLoader) setLoading(true);
    if (showLoader) setError('');
    const params = new URLSearchParams();
    if (start) params.set('from', start);
    if (end) params.set('to', end);
    try {
      const [dashboardRes, reportRes] = await Promise.all([
        api.get(`/admin/dashboard?${params.toString()}`),
        api.get(`/admin/reports?${params.toString()}`),
      ]);
      setData(dashboardRes.data?.data || null);
      setReportRows(reportRes.data?.data?.rows || []);
    } catch (err) {
      if (showLoader) setError(err.friendlyMessage || 'Data laporan gagal dimuat.');
    } finally {
      if (showLoader) setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard(monthStart, today);
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(() => loadDashboard(from, to, false), 10000);
    return () => window.clearInterval(intervalId);
  }, [from, to]);

  const applyRange = (event) => {
    event.preventDefault();
    if (from && to && from > to) {
      setError('Tanggal awal tidak boleh melewati tanggal akhir.');
      return;
    }
    loadDashboard();
  };

  if (loading && !data) return <LoadingState message="Memuat ringkasan layanan..." />;

  return (
    <div className="space-y-6">
      <style>{`@media print { body * { visibility: hidden !important; } #service-report-print, #service-report-print * { visibility: visible !important; } #service-report-print { position: absolute; inset: 0 auto auto 0; width: 100%; } .no-print { display: none !important; } }`}</style>
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Ringkasan Layanan Warga</h1>
          <p className="text-sm text-slate-600 mt-1">Statistik layanan dan arsip pengajuan berdasarkan rentang tanggal.</p>
        </div>
        <form onSubmit={applyRange} className="flex flex-col sm:flex-row sm:items-end gap-2 bg-white border border-slate-200 rounded-2xl p-3">
          <label className="text-xs font-semibold text-slate-600">Dari
            <input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className="block rounded-lg border border-slate-300 px-2 py-1.5 mt-1 text-sm" />
          </label>
          <label className="text-xs font-semibold text-slate-600">Sampai
            <input type="date" value={to} min={from || undefined} max={today} onChange={(event) => setTo(event.target.value)} className="block rounded-lg border border-slate-300 px-2 py-1.5 mt-1 text-sm" />
          </label>
          <button type="submit" disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-lg bg-desa-700 hover:bg-desa-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">
            <RefreshCw className="w-4 h-4" /> Tampilkan
          </button>
        </form>
      </div>

      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

      {loading ? <LoadingState message="Memperbarui laporan..." /> : data && (
        <>
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4 no-print" aria-label="Ringkasan laporan">
            {PANELS.map(({ key, title, to: route, count, icon: Icon, name, detail }) => {
              const rows = data[key] || [];
              return (
                <article key={key} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-600">{title}</p>
                      <p className="text-3xl font-extrabold text-slate-900 mt-1">{data.stats?.[count] ?? 0}</p>
                    </div>
                    <Icon className="w-6 h-6 text-desa-700" aria-hidden="true" />
                  </div>
                  <div className="mt-4 divide-y divide-slate-100">
                    {rows.slice(0, 4).map((row) => (
                      <div key={row.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-800 truncate">{name(row)}</p>
                          <p className="text-xs text-slate-500 truncate">{detail(row)}</p>
                        </div>
                        <StatusBadge status={row.status} />
                      </div>
                    ))}
                    {rows.length === 0 && <p className="text-sm text-slate-500 py-3">Belum ada laporan.</p>}
                  </div>
                  <Link to={route} className="inline-block text-sm font-semibold text-desa-700 hover:underline mt-2">Buka layanan</Link>
                </article>
              );
            })}
          </section>

          <section className="grid grid-cols-1 xl:grid-cols-3 gap-4 no-print" aria-label="Grafik jumlah pengajuan per status">
            <StatusChart title="Status E-Surat" rows={data.charts?.suratByStatus || []} />
            <StatusChart title="Status Emergensi" rows={data.charts?.emergencyByStatus || []} />
            <StatusChart title="Status E-Complain" rows={data.charts?.complaintsByStatus || []} />
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm no-print">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-900">Jejak Aktivitas Aparatur</h2>
                <p className="text-xs text-slate-500 mt-1">Perubahan status dan unggahan dokumen pada rentang tanggal terpilih.</p>
              </div>
            </div>
            {data.auditLogs?.length ? (
              <ol className="mt-4 divide-y divide-slate-100">
                {data.auditLogs.map((log) => (
                  <li key={log.id} className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{log.deskripsi}</p>
                      <p className="text-xs text-slate-500">{log.actor_nama || 'Akun aparatur'} · {log.aktivitas}</p>
                    </div>
                    <time className="text-xs text-slate-500 shrink-0">{formatDate(log.dibuat_pada, true)}</time>
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-slate-500 mt-4">Belum ada aktivitas tercatat pada periode ini.</p>}
          </section>

          <section id="service-report-print" className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-900">Rekap Pengajuan Layanan</h2>
                <p className="text-xs text-slate-500 mt-1">Periode {from || 'awal data'} sampai {to || 'sekarang'} · {reportRows.length} data</p>
              </div>
              <div className="flex flex-wrap gap-2 no-print">
                <button type="button" onClick={() => downloadCsv(reportRows, from, to)} disabled={!reportRows.length} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">
                  <Download className="w-4 h-4" /> Excel (CSV)
                </button>
                <button type="button" onClick={() => window.print()} disabled={!reportRows.length} className="inline-flex items-center gap-2 rounded-lg bg-desa-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  <Printer className="w-4 h-4" /> Cetak / Simpan PDF
                </button>
              </div>
            </div>
            <div className="table-scroll-region mt-4">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr><th className="px-3 py-2">Layanan</th><th className="px-3 py-2">Urgensi</th><th className="px-3 py-2">Nomor</th><th className="px-3 py-2">Warga / NIK</th><th className="px-3 py-2">Rincian</th><th className="px-3 py-2">Tanggal</th><th className="px-3 py-2">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportRows.map((row) => (
                    <tr key={`${row.layanan}-${row.nomor}`}>
                      <td className="px-3 py-2">{row.layanan}</td>
                      <td className="px-3 py-2">{row.urgensi || '-'}</td>
                      <td className="px-3 py-2 font-mono text-xs">{row.nomor}</td>
                      <td className="px-3 py-2">{row.warga}<span className="block text-xs text-slate-500">{row.nik}</span></td>
                      <td className="px-3 py-2">{row.rincian}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{formatDate(row.tanggal, true)}</td>
                      <td className="px-3 py-2"><StatusBadge status={row.status} /></td>
                    </tr>
                  ))}
                  {!reportRows.length && <tr><td colSpan={7} className="px-3 py-8 text-center text-slate-500">Belum ada pengajuan pada rentang tanggal ini.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
