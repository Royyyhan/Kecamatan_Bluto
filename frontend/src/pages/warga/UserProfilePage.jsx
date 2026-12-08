import { useState } from 'react';
import { KeyRound, Save, Shield, User } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

export default function UserProfilePage() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();

  const [profileForm, setProfileForm] = useState({
    nama: user?.nama || '',
    no_hp: user?.no_hp || '',
    alamat: user?.alamat || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPw, setSavingPw] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.put('/users/profile', profileForm);
      setUser(res.data?.data);
      showToast('Profil Anda berhasil diperbarui.');
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal memperbarui profil.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      showToast('Konfirmasi password baru tidak cocok.', 'error');
      return;
    }
    setSavingPw(true);
    try {
      await api.put('/users/change-password', pwForm);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showToast('Password berhasil diubah.');
    } catch (err) {
      showToast(err.friendlyMessage || 'Gagal mengubah password.', 'error');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Profil Saya</h1>
        <p className="text-sm text-slate-600 mt-1">Kelola informasi pribadi dan keamanan akun warga Anda.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Form Profil */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center gap-2.5 mb-5">
            <User className="w-5 h-5 text-desa-700" />
            <h2 className="text-lg font-bold text-slate-900">Identitas Warga</h2>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-nik" className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                  NIK (Tidak Dapat Diubah)
                </label>
                <input
                  id="prof-nik"
                  type="text"
                  value={user?.nik || ''}
                  disabled
                  className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-mono text-slate-600 cursor-not-allowed"
                />
              </div>
              <div>
                <label htmlFor="prof-role" className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                  Peran Akun
                </label>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-600">
                  <Shield className="w-4 h-4 text-desa-700" />
                  <span className="capitalize font-semibold">{user?.role} (Warga Desa)</span>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="prof-nama" className="block text-sm font-semibold text-slate-800 mb-1">
                Nama Lengkap
              </label>
              <input
                id="prof-nama"
                type="text"
                required
                value={profileForm.nama}
                onChange={(e) => setProfileForm((p) => ({ ...p, nama: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="prof-hp" className="block text-sm font-semibold text-slate-800 mb-1">
                Nomor HP / WhatsApp Aktif
              </label>
              <input
                id="prof-hp"
                type="tel"
                required
                value={profileForm.no_hp}
                onChange={(e) => setProfileForm((p) => ({ ...p, no_hp: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="prof-alamat" className="block text-sm font-semibold text-slate-800 mb-1">
                Alamat Lengkap
              </label>
              <textarea
                id="prof-alamat"
                rows={3}
                required
                value={profileForm.alamat}
                onChange={(e) => setProfileForm((p) => ({ ...p, alamat: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-xl bg-desa-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-desa-800 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {savingProfile ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </form>
        </section>

        {/* Ubah Password */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm h-fit">
          <div className="flex items-center gap-2.5 mb-5">
            <KeyRound className="w-5 h-5 text-desa-700" />
            <h2 className="text-lg font-bold text-slate-900">Ubah Password</h2>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label htmlFor="pw-current" className="block text-sm font-semibold text-slate-800 mb-1">
                Password Saat Ini
              </label>
              <input
                id="pw-current"
                type="password"
                required
                autoComplete="current-password"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="pw-new" className="block text-sm font-semibold text-slate-800 mb-1">
                Password Baru (Min. 6 Karakter)
              </label>
              <input
                id="pw-new"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={pwForm.newPassword}
                onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="pw-confirm" className="block text-sm font-semibold text-slate-800 mb-1">
                Konfirmasi Password Baru
              </label>
              <input
                id="pw-confirm"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={pwForm.confirmPassword}
                onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingPw}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <KeyRound className="w-4 h-4" />
              {savingPw ? 'Memproses...' : 'Perbarui Password'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

