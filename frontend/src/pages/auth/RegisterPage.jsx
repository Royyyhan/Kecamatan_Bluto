import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, UserPlus, Info } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    nik: '',
    nama: '',
    no_hp: '',
    alamat: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const validate = () => {
    const next = {};
    if (!/^\d{16}$/.test(form.nik.trim())) {
      next.nik = 'NIK wajib terdiri dari tepat 16 digit angka.';
    }
    if (form.nama.trim().length < 3) {
      next.nama = 'Nama lengkap minimal 3 karakter.';
    }
    if (!/^[0-9+\-\s]{9,20}$/.test(form.no_hp.trim())) {
      next.no_hp = 'Nomor HP/WhatsApp aktif minimal 9 digit angka.';
    }
    if (form.alamat.trim().length < 5) {
      next.alamat = 'Alamat lengkap minimal 5 karakter.';
    }
    if (form.password.length < 6) {
      next.password = 'Password minimal 6 karakter.';
    }
    if (form.confirmPassword !== form.password) {
      next.confirmPassword = 'Konfirmasi password tidak cocok.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await register({
        nik: form.nik.trim(),
        nama: form.nama.trim(),
        no_hp: form.no_hp.trim(),
        alamat: form.alamat.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      showToast('Registrasi berhasil. Silakan login untuk menggunakan layanan.');
      navigate('/login', { replace: true });
    } catch (err) {
      setServerError(err.friendlyMessage || 'Registrasi gagal. Periksa kembali data Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-desa-900 via-desa-800 to-slate-900 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-lg">
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-sm font-medium text-desa-100 hover:text-white mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Login
        </Link>

        <div className="bg-white rounded-3xl shadow-2xl border border-white/10 p-6 sm:p-8">
          <div className="mb-6">
            <div className="w-12 h-12 rounded-2xl bg-desa-700 text-white flex items-center justify-center mb-3 shadow-md">
              <UserPlus className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">Registrasi Akun Warga</h1>
            <p className="text-sm text-slate-600 mt-1">
              Sesuai SOP DesaDigital, siapkan KTP (16 digit NIK) dan nomor HP aktif (diutamakan nomor WhatsApp).
            </p>
          </div>

          <div className="mb-5 rounded-xl bg-desa-50 border border-desa-200 px-4 py-3 flex items-start gap-3 text-xs text-desa-900">
            <Info className="w-4 h-4 text-desa-700 shrink-0 mt-0.5" />
            <span>
              Pendaftaran publik hanya membuat akun <strong>Warga Desa</strong>. Verifikasi identitas dilakukan langsung oleh aparat desa saat pengajuan layanan (belum terintegrasi OTP WhatsApp atau Dukcapil).
            </span>
          </div>

          {serverError && (
            <div role="alert" className="mb-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="reg-nik" className="block text-sm font-semibold text-slate-800 mb-1">
                NIK (16 Digit) <span className="text-rose-600">*</span>
              </label>
              <input
                id="reg-nik"
                name="nik"
                type="text"
                inputMode="numeric"
                maxLength={16}
                value={form.nik}
                onChange={(e) => handleChange('nik', e.target.value.replace(/\D/g, ''))}
                aria-invalid={Boolean(errors.nik)}
                placeholder="Contoh: 3301010101010003"
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-base"
                required
              />
              {errors.nik && <p className="mt-1 text-xs text-rose-600 font-medium">{errors.nik}</p>}
            </div>

            <div>
              <label htmlFor="reg-nama" className="block text-sm font-semibold text-slate-800 mb-1">
                Nama Lengkap <span className="text-rose-600">*</span>
              </label>
              <input
                id="reg-nama"
                name="nama"
                type="text"
                autoComplete="name"
                value={form.nama}
                onChange={(e) => handleChange('nama', e.target.value)}
                aria-invalid={Boolean(errors.nama)}
                placeholder="Nama sesuai KTP"
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-base"
                required
              />
              {errors.nama && <p className="mt-1 text-xs text-rose-600 font-medium">{errors.nama}</p>}
            </div>

            <div>
              <label htmlFor="reg-hp" className="block text-sm font-semibold text-slate-800 mb-1">
                Nomor HP Aktif (Diutamakan WhatsApp) <span className="text-rose-600">*</span>
              </label>
              <input
                id="reg-hp"
                name="no_hp"
                type="tel"
                autoComplete="tel"
                value={form.no_hp}
                onChange={(e) => handleChange('no_hp', e.target.value)}
                aria-invalid={Boolean(errors.no_hp)}
                placeholder="Contoh: 081234567890"
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-base"
                required
              />
              {errors.no_hp && <p className="mt-1 text-xs text-rose-600 font-medium">{errors.no_hp}</p>}
            </div>

            <div>
              <label htmlFor="reg-alamat" className="block text-sm font-semibold text-slate-800 mb-1">
                Alamat Lengkap <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="reg-alamat"
                name="alamat"
                rows={2}
                autoComplete="street-address"
                value={form.alamat}
                onChange={(e) => handleChange('alamat', e.target.value)}
                aria-invalid={Boolean(errors.alamat)}
                placeholder="Dusun / Jalan / RT / RW"
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-base"
                required
              />
              {errors.alamat && <p className="mt-1 text-xs text-rose-600 font-medium">{errors.alamat}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-password" className="block text-sm font-semibold text-slate-800 mb-1">
                  Password <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(e) => handleChange('password', e.target.value)}
                    aria-invalid={Boolean(errors.password)}
                    placeholder="Min. 6 karakter"
                    className="w-full rounded-xl border border-slate-300 px-4 py-2.5 pr-10 text-base"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && <p className="mt-1 text-xs text-rose-600 font-medium">{errors.password}</p>}
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-sm font-semibold text-slate-800 mb-1">
                  Konfirmasi Password <span className="text-rose-600">*</span>
                </label>
                <input
                  id="reg-confirm"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.confirmPassword}
                  onChange={(e) => handleChange('confirmPassword', e.target.value)}
                  aria-invalid={Boolean(errors.confirmPassword)}
                  placeholder="Ulangi password"
                  className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-base"
                  required
                />
                {errors.confirmPassword && <p className="mt-1 text-xs text-rose-600 font-medium">{errors.confirmPassword}</p>}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-desa-700 px-5 py-3 text-base font-semibold text-white shadow-md hover:bg-desa-800 disabled:opacity-60 transition-colors"
            >
              <UserPlus className="w-5 h-5" />
              {submitting ? 'Mendaftarkan Akun...' : 'Daftar Akun Warga'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Sudah punya akun?{' '}
            <Link to="/login" className="font-semibold text-desa-700 hover:text-desa-800 underline underline-offset-2">
              Login di sini
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

