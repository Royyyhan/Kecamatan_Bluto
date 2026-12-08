import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, Info } from 'lucide-react';
import api from '../../services/api';
import { formatNumber } from '../../utils/formatters';
import LoadingState from '../../components/LoadingState';

const CHART_COLORS = ['#047857', '#0ea5e9', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6'];

export default function DemografiPublicPage() {
  const [data, setData] = useState({ tahun: 2026, availableYears: [], items: [] });
  const [selectedYear, setSelectedYear] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const query = selectedYear ? `?tahun=${selectedYear}` : '';
    api
      .get(`/demografi${query}`)
      .then((res) => setData(res.data?.data || { tahun: 2026, availableYears: [], items: [] }))
      .finally(() => setLoading(false));
  }, [selectedYear]);

  if (loading) return <LoadingState message="Memuat statistik demografi..." />;

  const umum = data.items.filter((i) => i.kategori === 'Umum');
  const pendidikan = data.items.filter((i) => i.kategori === 'Pendidikan');
  const pekerjaan = data.items.filter((i) => i.kategori === 'Pekerjaan');
  const gender = data.items.filter((i) => i.kategori === 'Jenis Kelamin');
  const hasDemo = data.items.some((i) => i.is_demo === 1);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-desa-700 inline-flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4" /> Data Agregat Kependudukan
          </span>
          <h1 className="text-3xl font-extrabold text-slate-900 mt-1">Demografi DesaDigital</h1>
          <p className="text-sm text-slate-600 mt-1">
            Statistik jumlah penduduk, luas wilayah, tingkat pendidikan, mata pencaharian, dan status kemajuan desa.
          </p>
        </div>

        {data.availableYears.length > 0 && (
          <div>
            <label htmlFor="demografi-year" className="block text-xs font-semibold text-slate-600 mb-1">
              Tahun Data
            </label>
            <select
              id="demografi-year"
              value={selectedYear || data.tahun}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold"
            >
              {data.availableYears.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {hasDemo && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-3 text-xs sm:text-sm text-amber-900">
          <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <span>
            Sebagian angka yang ditampilkan merupakan <strong>data simulasi contoh</strong> untuk demonstrasi sistem dan dapat diperbarui langsung oleh Admin Desa sesuai monografi resmi desa.
          </span>
        </div>
      )}

      {/* Kartu Indikator Umum */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {umum.map((item) => (
          <div key={item.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">{item.nama_indikator}</p>
            <p className="text-2xl font-extrabold text-desa-800 mt-2">
              {formatNumber(item.nilai)} <span className="text-sm font-semibold text-slate-500">{item.satuan}</span>
            </p>
          </div>
        ))}
      </div>

      {/* Grafik Pendidikan & Pekerjaan */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900 mb-4">Tingkat Pendidikan Penduduk</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pendidikan.map((p) => ({ name: p.nama_indikator, nilai: Number(p.nilai) }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="nilai" fill="#047857" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900 mb-4">Komposisi Pekerjaan &amp; Jenis Kelamin</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pekerjaan.map((p) => ({ name: p.nama_indikator, value: Number(p.nilai) }))}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  label={({ name }) => name.split('/')[0]}
                >
                  {pekerjaan.map((_, index) => (
                    <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          {gender.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-4 text-sm">
              {gender.map((g) => (
                <span key={g.id} className="text-slate-700">
                  <strong>{g.nama_indikator}:</strong> {formatNumber(g.nilai)} {g.satuan}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tabel Lengkap Demografi */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 id="demografi-table-title" className="text-lg font-bold text-slate-900">
            Tabel Rincian Statistik Demografi ({data.tahun})
          </h2>
        </div>
        <div tabIndex={0} role="region" aria-labelledby="demografi-table-title" className="table-scroll-region">
          <table className="text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-6 py-3 font-semibold">Kategori</th>
                <th className="px-6 py-3 font-semibold">Indikator</th>
                <th className="px-6 py-3 font-semibold">Nilai</th>
                <th className="px-6 py-3 font-semibold">Satuan</th>
                <th className="px-6 py-3 font-semibold">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="px-6 py-3 font-semibold text-desa-700">{row.kategori}</td>
                  <th className="px-6 py-3 font-medium text-slate-900">{row.nama_indikator}</th>
                  <td className="px-6 py-3 font-bold text-slate-900">{formatNumber(row.nilai)}</td>
                  <td className="px-6 py-3 text-slate-600">{row.satuan}</td>
                  <td className="px-6 py-3 text-slate-500">{row.keterangan || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

