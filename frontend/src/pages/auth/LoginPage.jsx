import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

export default function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [nik, setNik] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  const validate = () => {
    const nextErrors = {};
    if (!/^\d{16}$/.test(nik.trim())) {
      nextErrors.nik = 'NIK wajib terdiri dari tepat 16 digit angka.';
    }
    if (!password) {
      nextErrors.password = 'Password wajib diisi.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const user = await login({ nik: nik.trim(), password });
      showToast(`Selamat datang kembali, ${user.nama}!`);
      if (user.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else {
        const requestedPath = location.state?.from?.pathname;
        navigate(requestedPath?.startsWith('/user/') ? requestedPath : '/user/dashboard', { replace: true });
      }
    } catch (err) {
      setServerError(err.friendlyMessage || 'NIK atau password tidak valid.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-desa-900 via-desa-800 to-slate-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white rounded-3xl shadow-2xl border border-white/10 p-8">
          <div className="text-center mb-8">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-desa-700 text-white flex items-center justify-center shadow-lg shadow-desa-700/30 mb-4">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">Masuk ke Layanan Desa</h1>
            <p className="text-sm text-slate-600 mt-1.5">
              Login terlebih dahulu untuk menggunakan layanan E-Surat, Emergensi, E-Complain, dan informasi E-Pajak.
            </p>
          </div>

          {serverError && (
            <div role="alert" className="mb-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <label htmlFor="login-nik" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Nomor Induk Kependudukan (NIK) <span className="text-rose-600">*</span>
              </label>
              <input
                id="login-nik"
                name="nik"
                type="text"
                inputMode="numeric"
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={16}
                value={nik}
                onChange={(e) => {
                  setNik(e.target.value.replace(/\D/g, ''));
                  if (errors.nik) setErrors((prev) => ({ ...prev, nik: '' }));
                }}
                aria-invalid={Boolean(errors.nik)}
                aria-describedby="login-nik-help"
                placeholder="Masukkan 16 digit NIK"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-desa-600 focus:ring-2 focus:ring-desa-600/20"
                required
              />
              <p id="login-nik-help" className={`mt-1 text-xs ${errors.nik ? 'text-rose-600 font-medium' : 'text-slate-500'}`}>
                {errors.nik || 'Gunakan NIK 16 digit yang terdaftar di sistem.'}
              </p>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Password <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
                  }}
                  aria-invalid={Boolean(errors.password)}
                  placeholder="Masukkan password Anda"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 pr-12 text-base text-slate-900 placeholder:text-slate-400 focus:border-desa-600 focus:ring-2 focus:ring-desa-600/20"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-rose-600 font-medium">{errors.password}</p>}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-desa-700 px-5 py-3 text-base font-semibold text-white shadow-md hover:bg-desa-800 disabled:opacity-60 transition-colors"
            >
              <LogIn className="w-5 h-5" />
              {submitting ? 'Memverifikasi...' : 'Login'}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-100 text-center">
            <p className="text-sm text-slate-600">
              Belum memiliki akun warga?{' '}
              <Link to="/register" className="font-semibold text-desa-700 hover:text-desa-800 underline underline-offset-2">
                Registrasi Warga Sekarang
              </Link>
            </p>
            <p className="text-xs text-slate-400 mt-3">
              Hak akses diarahkan otomatis sesuai data peran akun Anda di server.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

