import { useEffect, useState } from 'react';
import { AlertTriangle, FileText, MessageSquareWarning, ShoppingBag } from 'lucide-react';
import api from '../../services/api';
import { formatDate, formatRupiah } from '../../utils/formatters';
import LoadingState from '../../components/LoadingState';
import StatusBadge from '../../components/StatusBadge';

export default function UserRiwayatPage() {
  const [loading, setLoading] = useState(true);
  const [surat, setSurat] = useState([]);
  const [emergency, setEmergency] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [products, setProducts] = useState([]);

  useEffect(() => {
    Promise.all([
      api.get('/surat?limit=20'),
      api.get('/emergency?limit=20'),
      api.get('/complaints?limit=20'),
      api.get('/products/my?limit=20'),
    ])
      .then(([sRes, eRes, cRes, pRes]) => {
        setSurat(sRes.data?.data || []);
        setEmergency(eRes.data?.data || []);
        setComplaints(cRes.data?.data || []);
        setProducts(pRes.data?.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState message="Memuat seluruh riwayat aktivitas..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Riwayat Aktivitas Saya</h1>
        <p className="text-sm text-slate-600 mt-1">
          Catatan lengkap pengajuan surat, laporan emergency, pengaduan, dan produk Market milik Anda.
        </p>
      </div>

      {/* Pengajuan Surat */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h2 className="font-bold text-slate-900 flex items-center gap-2 mb-4">
          <FileText className="w-5 h-5 text-desa-700" /> Pengajuan E-Surat ({surat.length})
        </h2>
        {surat.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada pengajuan surat.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {surat.map((s) => (
              <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm text-slate-900">{s.nama_layanan}</p>
                  <p className="text-xs text-slate-500 font-mono">
                    {s.nomor_pengajuan} &bull; {formatDate(s.diajukan_pada, true)}
                  </p>
                </div>
                <StatusBadge status={s.status} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Emergency & E-Complain */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="font-bold text-slate-900 flex items-center gap-2 mb-4">
            <AlertTriangle className="w-5 h-5 text-rose-600" /> Laporan Emergency ({emergency.length})
          </h2>
          {emergency.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada laporan emergency.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {emergency.map((e) => (
                <div key={e.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm text-slate-900">{e.judul}</p>
                    <p className="text-xs text-slate-500">{e.lokasi} &bull; {formatDate(e.dibuat_pada)}</p>
                  </div>
                  <StatusBadge status={e.status} />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="font-bold text-slate-900 flex items-center gap-2 mb-4">
            <MessageSquareWarning className="w-5 h-5 text-amber-600" /> Pengaduan E-Complain ({complaints.length})
          </h2>
          {complaints.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada pengaduan.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {complaints.map((c) => (
                <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm text-slate-900">{c.judul}</p>
                    <p className="text-xs text-slate-500">{formatDate(c.dibuat_pada)}</p>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Produk yang Dikelola */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h2 className="font-bold text-slate-900 flex items-center gap-2 mb-4">
          <ShoppingBag className="w-5 h-5 text-blue-600" /> Produk Market yang Dikelola ({products.length})
        </h2>
        {products.length === 0 ? (
          <p className="text-sm text-slate-500">Anda belum mengelola produk UMKM.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {products.map((p) => (
              <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm text-slate-900">{p.nama_produk}</p>
                  <p className="text-xs text-slate-500">
                    {p.nama_kategori} &bull; {formatRupiah(p.harga)}
                  </p>
                </div>
                <StatusBadge status={p.status} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

