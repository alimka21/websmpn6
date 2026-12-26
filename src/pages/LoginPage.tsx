import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuthStore, Role } from '../store/authStore';
import { ArrowRight, ArrowLeft, Eye, EyeOff, Shield, GraduationCap, User, Loader2, AlertCircle } from 'lucide-react';
import HeroIlustrasi from '../components/HeroIlustrasi';
import { Lambang } from '../components/SiteHeader';
import { useSiteConfig } from '../hooks/useSiteConfig';

interface RoleOption {
  value: Role;
  label: string;
  Icon: React.ElementType;
  idLabel: string;
  idPlaceholder: string;
  idType: 'email' | 'text';
  idInputMode?: 'numeric' | 'email';
}

const ROLES: RoleOption[] = [
  {
    value: 'SUPER_ADMIN',
    label: 'Admin',
    Icon: Shield,
    idLabel: 'Alamat Email',
    idPlaceholder: 'Contoh: admin@sekolah.sch.id',
    idType: 'email',
    idInputMode: 'email',
  },
  {
    value: 'GURU',
    label: 'Guru',
    Icon: GraduationCap,
    idLabel: 'Email atau NIP',
    idPlaceholder: 'Email atau NIP (cth: 19870101…)',
    idType: 'text',
  },
  {
    value: 'SISWA',
    label: 'Siswa',
    Icon: User,
    idLabel: 'Nomor Induk Siswa (NIS)',
    idPlaceholder: 'Contoh: 20250001',
    idType: 'text',
    idInputMode: 'numeric',
  },
];

export default function LoginPage() {
  const [role, setRole] = useState<Role>('SISWA');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldError, setFieldError] = useState<{ identifier?: string; password?: string }>({});

  const navigate  = useNavigate();
  const location  = useLocation();
  const { login, isLoading } = useAuthStore();
  const cfg = useSiteConfig();
  const schoolName = cfg.namaSekolah || 'Portal Sekolah';

  const roleOpt = ROLES.find(r => r.value === role)!;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const salah: typeof fieldError = {};
    if (!identifier.trim()) salah.identifier = `${roleOpt.idLabel} wajib diisi`;
    else if (role === 'SUPER_ADMIN' && !identifier.includes('@')) salah.identifier = 'Format email tidak valid';
    if (!password.trim()) salah.password = 'Kata sandi wajib diisi';
    setFieldError(salah);
    if (salah.identifier || salah.password) return;

    try {
      await login(identifier, password, role);
      const from = location.state?.from?.pathname;
      if (from) {
        navigate(from, { replace: true });
      } else {
        const dash: Record<Role, string> = {
          SUPER_ADMIN: '/dashboard/admin',
          GURU:        '/dashboard/guru',
          SISWA:       '/dashboard/siswa',
        };
        navigate(dash[role], { replace: true });
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Login gagal, periksa kredensial Anda');
    }
  };

  return (
    <div className="grid min-h-screen bg-bone-50 font-body text-ink/80 antialiased selection:bg-navy-200 selection:text-ink lg:grid-cols-2">

      {/* ── Panel branding: pita atas di ponsel, separuh layar di desktop ── */}
      <aside className="relative isolate flex h-72 flex-col overflow-hidden bg-navy-950 p-6 text-white lg:sticky lg:top-0 lg:h-screen lg:p-12 xl:p-16">
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-navy-700 via-navy-900 to-navy-950" />
        <div className="bg-kawung absolute inset-0 -z-10 text-white opacity-[0.05]" />
        <HeroIlustrasi className="absolute inset-x-0 bottom-0 -z-10 h-56 w-full lg:h-[44%]" />

        <Link to="/" className="flex w-fit max-w-full items-center gap-3">
          <Lambang logoUrl={cfg.logoUrl} nama={schoolName} className="h-11 w-11 ring-2 ring-white/20" />
          <span className="min-w-0">
            <span className="block truncate font-display text-lg font-extrabold leading-tight tracking-tight">{schoolName}</span>
            <span className="block text-xs text-bone-100/70">Portal Akademik</span>
          </span>
        </Link>

        <div className="mt-12 hidden max-w-lg lg:block xl:mt-16">
          <h2 className="font-display text-4xl font-extrabold leading-tight tracking-tight xl:text-5xl">
            Selamat datang di
            <span className="block text-bone-300">Portal Akademik</span>
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-bone-100/85">
            Satu akun untuk ujian online, nilai, presensi, dan informasi sekolah.
          </p>
        </div>
      </aside>

      {/* ── Kolom form ── */}
      <div className="flex flex-col items-center px-4 pb-10 lg:justify-center lg:p-12">
      <main className="relative z-10 -mt-14 flex w-full max-w-[460px] flex-col lg:mt-0">

        {/* ── Login card ── */}
        <section className="w-full rounded-3xl bg-white p-6 shadow-xl shadow-ink/10 ring-1 ring-bone-200 md:p-9">
          <div className="mb-7">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Masuk ke akun Anda</h1>
            <p className="mt-2 text-ink/60">Pilih peran, lalu masukkan data login Anda.</p>
          </div>

          {/* Role selector — segmented control */}
          <div className="mb-7">
            <span className="block text-sm font-semibold text-on-surface mb-2.5">Masuk sebagai</span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-bone-100 rounded-2xl" role="group" aria-label="Pilih peran">
              {ROLES.map(({ value, label, Icon }) => {
                const active = role === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => { setRole(value); setIdentifier(''); setErrorMsg(''); setFieldError({}); }}
                    disabled={isLoading}
                    aria-pressed={active}
                    className={`flex items-center justify-center gap-2 py-2.5 px-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
                      active
                        ? 'bg-navy-700 text-white shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Error banner */}
          {errorMsg && (
            <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-xl border border-error/20 bg-error-container/60 px-4 py-3 text-sm text-on-error-container font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleLogin} noValidate className="space-y-5">

            {/* Identifier */}
            <div className="space-y-2">
              <label htmlFor="identifier" className="block text-sm font-semibold text-on-surface">
                {roleOpt.idLabel}
              </label>
              <input
                id="identifier"
                type={roleOpt.idType}
                inputMode={roleOpt.idInputMode}
                placeholder={roleOpt.idPlaceholder}
                value={identifier}
                onChange={e => { setIdentifier(e.target.value); setFieldError(f => ({ ...f, identifier: undefined })); }}
                disabled={isLoading}
                autoComplete={role === 'SISWA' ? 'username' : role === 'GURU' ? 'username' : 'email'}
                aria-invalid={!!fieldError.identifier}
                aria-describedby={fieldError.identifier ? 'identifier-error' : undefined}
                className={`w-full px-4 py-3 bg-white rounded-xl border focus:ring-4 transition-all outline-none text-base ${fieldError.identifier ? 'border-error focus:ring-error/10' : 'border-bone-300 focus:border-navy-700 focus:ring-navy-700/10'}`}
              />
              {fieldError.identifier && <p id="identifier-error" className="text-sm text-error">{fieldError.identifier}</p>}
            </div>

            {/* Password */}
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <label htmlFor="password" className="text-sm font-semibold text-on-surface">
                  Kata Sandi
                </label>
                <button
                  type="button"
                  onClick={() => toast.info('Silakan hubungi administrator sekolah untuk reset password')}
                  className="text-sm font-semibold text-primary hover:underline decoration-2 transition-all"
                >
                  Lupa sandi?
                </button>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Masukkan sandi..."
                  value={password}
                  onChange={e => { setPassword(e.target.value); setFieldError(f => ({ ...f, password: undefined })); }}
                  disabled={isLoading}
                  autoComplete="current-password"
                  aria-invalid={!!fieldError.password}
                  aria-describedby={fieldError.password ? 'password-error' : undefined}
                  className={`w-full px-4 py-3 pr-12 bg-white rounded-xl border focus:ring-4 transition-all outline-none text-base ${fieldError.password ? 'border-error focus:ring-error/10' : 'border-bone-300 focus:border-navy-700 focus:ring-navy-700/10'}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  disabled={isLoading}
                  aria-label={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary transition-colors p-1"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {fieldError.password && <p id="password-error" className="text-sm text-error">{fieldError.password}</p>}
            </div>

            {/* Submit */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-primary text-white font-semibold py-3.5 rounded-full shadow-lg shadow-navy-900/20 hover:bg-primary-container active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 group disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <span>Masuk sebagai {roleOpt.label}</span>
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            </div>
          </form>
        </section>

        {/* Footer */}
        <footer className="mt-8 flex justify-center">
          <Link
            to="/"
            className="flex items-center gap-2 text-sm text-on-surface-variant font-medium hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Beranda
          </Link>
        </footer>

      </main>
      </div>
    </div>
  );
}
