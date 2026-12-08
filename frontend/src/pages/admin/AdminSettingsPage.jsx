import UserProfilePage from '../warga/UserProfilePage';
import { ShieldCheck, Database, Lock } from 'lucide-react';

export default function AdminSettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Pengaturan Sistem &amp; Akun Admin</h1>
        <p className="text-sm text-slate-600 mt-1">
          Kelola keamanan akun admin Anda serta informasi konfigurasi sistem DesaDigital.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm mb-2">
            <ShieldCheck className="w-4 h-4 text-desa-700" /> Autentikasi &amp; RBAC
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Menggunakan JWT HttpOnly Cookie dengan verifikasi role langsung dari MySQL dan proteksi endpoint admin.
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm mb-2">
            <Database className="w-4 h-4 text-desa-700" /> Penyimpanan MySQL
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Terhubung langsung dengan database relasional MySQL `desadigital` menggunakan mysql2 pool.
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm mb-2">
            <Lock className="w-4 h-4 text-desa-700" /> Privasi Dokumen Warga
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Lampiran surat, hasil surat resmi, dan foto emergency disimpan di folder privat yang hanya dapat diakses pemilik &amp; admin.
          </p>
        </div>
      </div>

      {/* Pengaturan Akun Admin (Profil & Ubah Password) */}
      <div className="pt-2">
        <UserProfilePage />
      </div>
    </div>
  );
}

