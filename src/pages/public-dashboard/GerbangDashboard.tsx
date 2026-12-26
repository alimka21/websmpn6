import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { KeyRound, Loader2 } from 'lucide-react';
import api from '../../lib/api';
import { ambilTokenAkses, AKSES_HABIS, simpanTokenAkses, type DetailAksesHabis } from '../../lib/aksesDashboard';
import { Memuat } from '../../components/PublicLayout';
import { useAuthStore } from '../../store/authStore';
import DashboardPublikLayout, { KARTU, KOLOM, LABEL, TOMBOL } from './DashboardPublikLayout';

/**
 * Meminta kode akses sebelum halaman dashboard publik dimuat.
 * Server tetap memeriksa setiap permintaan; ini hanya tampilannya.
 */
export default function GerbangDashboard() {
  const role         = useAuthStore(s => s.user?.role);
  const cekLogin     = useAuthStore(s => s.isLoading && !!s.token);
  const [punyaKode, setPunyaKode] = useState(() => !!ambilTokenAkses('dashboard'));
  const [ditolak, setDitolak]     = useState(false);
  const [kode, setKode]         = useState('');
  const [error, setError]       = useState('');
  const [memeriksa, setMemeriksa] = useState(false);

  // Token habis atau kode diganti admin: minta kode lagi
  useEffect(() => {
    const tutup = (e: Event) => {
      const { jenis, pesan } = (e as CustomEvent<DetailAksesHabis>).detail;
      if (jenis !== 'dashboard') return;
      setPunyaKode(false);
      setDitolak(true);
      setError(pesan);
    };
    window.addEventListener(AKSES_HABIS, tutup);
    return () => window.removeEventListener(AKSES_HABIS, tutup);
  }, []);

  // Admin dan guru yang login tidak perlu kode, kecuali server menolak sesinya
  const staf = role === 'SUPER_ADMIN' || role === 'GURU';
  if (punyaKode || (staf && !ditolak)) return <Outlet />;

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (kode.length !== 6) { setError('Kode akses harus 6 karakter'); return; }
    setMemeriksa(true);
    setError('');
    try {
      const r = await api.post<{ token: string }>('/api/presensi/verify-akses', { jenis: 'dashboard', kode });
      simpanTokenAkses('dashboard', r.token);
      setKode('');
      setPunyaKode(true);
    } catch (err: any) {
      setError(err?.message || 'Gagal memeriksa kode. Coba lagi.');
    } finally {
      setMemeriksa(false);
    }
  };

  return (
    <DashboardPublikLayout title="Dashboard Siswa" desc="Data kehadiran, potensi, dan nilai siswa. Hanya untuk warga sekolah yang memegang kode akses.">
      {cekLogin && !ditolak ? <div className={KARTU}><Memuat teks="Memeriksa akses..." /></div> : <form onSubmit={kirim} noValidate className={`${KARTU} mx-auto max-w-md p-6 sm:p-8`}>
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-navy-50 text-navy-700"><KeyRound className="h-5 w-5" /></span>
        <h2 className="mt-4 font-display text-xl font-bold text-ink">Masukkan kode akses</h2>
        <p className="mt-1 text-sm text-ink/60">Kode terdiri dari 6 karakter. Minta ke admin sekolah bila belum punya.</p>
        <label htmlFor="kode-dashboard" className={`${LABEL} mt-6`}>Kode akses</label>
        <input
          id="kode-dashboard"
          autoFocus
          autoComplete="off"
          maxLength={6}
          value={kode}
          onChange={e => { setKode(e.target.value.toUpperCase()); setError(''); }}
          aria-invalid={!!error}
          aria-describedby={error ? 'kode-dashboard-error' : undefined}
          className={`${KOLOM} text-center !text-xl font-bold tracking-[0.4em] ${error ? '!border-red-600' : ''}`}
        />
        {error && <p id="kode-dashboard-error" role="alert" className="mt-1.5 text-xs text-red-700">{error}</p>}
        <button type="submit" disabled={memeriksa} className={`${TOMBOL} mt-5 w-full`}>
          {memeriksa ? <><Loader2 className="h-4 w-4 animate-spin" /> Memeriksa...</> : 'Buka Dashboard'}
        </button>
      </form>}
    </DashboardPublikLayout>
  );
}
