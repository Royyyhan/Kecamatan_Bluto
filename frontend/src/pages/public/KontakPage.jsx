import { useOutletContext } from 'react-router-dom';
import { Clock, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function KontakPage() {
  const { villageProfile } = useOutletContext() || {};

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <span className="text-xs font-bold uppercase tracking-wider text-desa-700">Pusat Informasi &amp; Bantuan</span>
        <h1 className="text-3xl font-extrabold text-slate-900 mt-1">Kontak Kantor DesaDigital</h1>
        <p className="text-sm text-slate-600 mt-1">
          Hubungi perangkat desa atau gunakan layanan digital warga secara online untuk pengaduan dan permohonan surat.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
          <h2 className="text-lg font-bold text-slate-900">Informasi Kontak Resmi</h2>
          <div className="space-y-4 text-sm text-slate-700">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-desa-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">Alamat Balai Desa</p>
                <p className="text-slate-600">{villageProfile?.alamat || 'Jl. Balai Desa Digital No. 1'}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-desa-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">Telepon / Layanan Warga</p>
                <p className="text-slate-600">{villageProfile?.telepon || '(0281) 000-1234'}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-desa-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">Email Resmi</p>
                <p className="text-slate-600">{villageProfile?.email || 'pelayanan@desadigital.desa.id'}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-desa-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">Jam Pelayanan Tatap Muka</p>
                <p className="text-slate-600">{villageProfile?.jam_pelayanan || 'Senin - Jumat, 08.00 - 15.00 WIB'}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-desa-900 text-white rounded-3xl p-6 sm:p-8 shadow-md flex flex-col justify-between">
          <div>
            <ShieldCheck className="w-8 h-8 text-desa-300 mb-3" />
            <h2 className="text-xl font-extrabold">Butuh Layanan Cepat?</h2>
            <p className="text-sm text-desa-100 mt-2 leading-relaxed">
              Warga dapat langsung menyampaikan pengaduan melalui fitur E-Complain atau melaporkan kejadian mendesak lewat layanan Emergency setelah masuk ke akun warga.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/user/e-complain"
              className="rounded-xl bg-white text-desa-900 px-4 py-2.5 text-sm font-bold hover:bg-desa-50"
            >
              Buka E-Complain
            </Link>
            <Link
              to="/user/emergency"
              className="rounded-xl bg-rose-600 text-white px-4 py-2.5 text-sm font-bold hover:bg-rose-700"
            >
              Laporan Emergency
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

