import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Info, Wallet } from 'lucide-react';
import api from '../../services/api';
import { formatRupiah } from '../../utils/formatters';
import LoadingState from '../../components/LoadingState';

export default function KeuanganPublicPage() {
  const [data, setData] = useState({ tahun: 2026, availableYears: [], summary: {}, items: [] });
  const [selectedYear, setSelectedYear] = useState('');
  const [jenisFilter, setJenisFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedYear) params.set('tahun', selectedYear);
    if (jenisFilter) params.set('jenis_anggaran', jenisFilter);
    api
      .get(`/keuangan?${params.toString()}`)
      .then((res) => setData(res.data?.data || { tahun: 2026, availableYears: [], summary: {}, items: [] }))
      .finally(() => setLoading(false));
  }, [selectedYear, jenisFilter]);

  if (loading) return <LoadingState message="Memuat transparansi keuangan APBDes..." />;

  const chartData = [
    {
      nama: 'Pendapatan',
      Anggaran: data.summary?.pendapatan?.anggaran || 0,
      Realisasi: data.summary?.pendapatan?.realisasi || 0,
    },
    {
      nama: 'Belanja',
      Anggaran: data.summary?.belanja?.anggaran || 0,
      Realisasi: data.summary?.belanja?.realisasi || 0,
    },
    {
      nama: 'Pembiayaan',
      Anggaran: data.summary?.pembiayaan?.anggaran || 0,
      Realisasi: data.summary?.pembiayaan?.realisasi || 0,
    },
  ];

  const hasDemo = data.items.some((i) => i.is_demo === 1);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-desa-700 inline-flex items-center gap-1.5">
            <Wallet className="w-4 h-4" /> Transparansi APBDesa
          </span>
          <h1 className="text-3xl font-extrabold text-slate-900 mt-1">Keuangan &amp; Realisasi APBDes</h1>
          <p className="text-sm text-slate-600 mt-1">
            Informasi publik pendapatan, belanja, pembiayaan, serta realisasi anggaran desa.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {data.availableYears.length > 0 && (
            <select
              aria-label="Pilih tahun anggaran"
              value={selectedYear || data.tahun}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold"
            >
              {data.availableYears.map((y) => (
                <option key={y} value={y}>Tahun {y}</option>
              ))}
            </select>
          )}
          <select
            aria-label="Filter jenis anggaran"
            value={jenisFilter}
            onChange={(e) => setJenisFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold"
          >
            <option value="">Semua Jenis</option>
            <option value="pendapatan">Pendapatan</option>
            <option value="belanja">Belanja</option>
            <option value="pembiayaan">Pembiayaan</option>
          </select>
        </div>
      </div>

      {hasDemo && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-3 text-xs sm:text-sm text-amber-900">
          <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <span>
            Data APBDes yang tampil saat ini bertanda <strong>Data Simulasi</strong> untuk demonstrasi. Aparat desa dapat mengelola dan memperbarui angka APBDes resmi melalui Panel Admin.
          </span>
        </div>
      )}

      {/* Ringkasan Kartu */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {chartData.map((c) => {
          const pct = c.Anggaran > 0 ? Math.round((c.Realisasi / c.Anggaran) * 100) : 0;
          return (
            <div key={c.nama} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{c.nama} Desa</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">{formatRupiah(c.Anggaran)}</p>
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-600">Realisasi: <strong className="text-desa-700">{formatRupiah(c.Realisasi)}</strong></span>
                <span className="font-bold text-desa-700 bg-desa-50 px-2 py-0.5 rounded-full">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Grafik Perbandingan */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900 mb-4">Perbandingan Anggaran dan Realisasi ({data.tahun})</h2>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="nama" />
              <YAxis tickFormatter={(val) => `${Math.round(val / 1000000)}Jt`} />
              <Tooltip formatter={(val) => formatRupiah(val)} />
              <Legend />
              <Bar dataKey="Anggaran" fill="#047857" radius={[8, 8, 0, 0]} />
              <Bar dataKey="Realisasi" fill="#34d399" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tabel Rincian Anggaran */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 id="keuangan-table-title" className="text-lg font-bold text-slate-900">
            Rincian Anggaran &amp; Realisasi APBDes {data.tahun}
          </h2>
        </div>
        <div tabIndex={0} role="region" aria-labelledby="keuangan-table-title" className="table-scroll-region">
          <table className="text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-6 py-3 font-semibold">Jenis</th>
                <th className="px-6 py-3 font-semibold">Bidang / Kategori</th>
                <th className="px-6 py-3 font-semibold">Deskripsi</th>
                <th className="px-6 py-3 font-semibold text-right">Anggaran</th>
                <th className="px-6 py-3 font-semibold text-right">Realisasi</th>
                <th className="px-6 py-3 font-semibold text-right">Capaian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((row) => {
                const agg = Number(row.jumlah_anggaran);
                const real = Number(row.jumlah_realisasi);
                const pct = agg > 0 ? Math.round((real / agg) * 100) : 0;
                return (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-6 py-3 uppercase text-xs font-bold text-desa-700">{row.jenis_anggaran}</td>
                    <th className="px-6 py-3 font-semibold text-slate-900">{row.kategori}</th>
                    <td className="px-6 py-3 text-slate-600">{row.deskripsi}</td>
                    <td className="px-6 py-3 text-right font-medium text-slate-900">{formatRupiah(agg)}</td>
                    <td className="px-6 py-3 text-right font-bold text-desa-700">{formatRupiah(real)}</td>
                    <td className="px-6 py-3 text-right font-semibold text-slate-700">{pct}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

