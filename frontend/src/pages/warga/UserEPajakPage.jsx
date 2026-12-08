import { Link } from 'react-router-dom';
import { Clock, Info, Percent, ShieldCheck } from 'lucide-react';

export default function UserEPajakPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Informasi Layanan E-Pajak</h1>
        <p className="text-sm text-slate-600 mt-1">
          Informasi mengenai fitur E-Pajak sesuai dokumen SOP Pelayanan Online DesaDigital.
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Percent className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">E-Pajak DesaDigital</h2>
              <p className="text-xs text-slate-500">Kepatuhan Pajak Masyarakat Desa</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 text-amber-800 px-4 py-1.5 text-xs font-bold self-start sm:self-center">
            <Clock className="w-4 h-4" />
            Status: Belum Aktif / Dalam Pengembangan
          </span>
        </div>

        <div className="rounded-2xl bg-blue-50 border border-blue-200 p-5 flex items-start gap-3.5 text-sm text-blue-950">
          <Info className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
          <div className="space-y-2">
            <p className="font-bold">Tujuan Layanan (Berdasarkan SOP DesaDigital):</p>
            <p className="leading-relaxed">
              Fitur E-Pajak dirancang sebagai fitur akses untuk mendorong masyarakat taat membayar pajak agar dapat mengakses kebutuhan pelayanan di desa dengan tertib.
            </p>
            <p className="leading-relaxed">
              Sesuai keterangan pada SOP resmi, fitur E-Pajak <strong>saat ini belum efektif (belum aktif)</strong>. Oleh karena itu, belum terdapat transaksi pembayaran pajak online pada halaman ini dan fitur ini <strong>tidak memblokir</strong> akses warga terhadap layanan E-Surat, Emergency, maupun E-Complain.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-desa-50 border border-desa-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-desa-700 shrink-0 mt-0.5" />
            <div className="text-sm text-desa-900">
              <p className="font-bold">Seluruh Layanan Utama Tetap Dapat Digunakan</p>
              <p className="text-xs mt-0.5">Silakan gunakan E-Surat, Emergency, dan E-Complain seperti biasa.</p>
            </div>
          </div>
          <Link
            to="/user/e-surat"
            className="rounded-xl bg-desa-700 px-4 py-2 text-xs font-semibold text-white hover:bg-desa-800 shrink-0 self-start sm:self-center"
          >
            Buka Layanan E-Surat
          </Link>
        </div>
      </div>
    </div>
  );
}

