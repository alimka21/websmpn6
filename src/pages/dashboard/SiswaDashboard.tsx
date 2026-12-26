import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FileText, ClipboardList, TrendingUp, ArrowRight, Sparkles, BookOpen } from 'lucide-react';
import { toast } from 'sonner';
import api from '../../lib/api';
import { ErrorState } from '../../components/ui/ErrorState';
import { ChipNilai } from '../../components/Nilai';

function StatCard({ icon: Icon, label, value }: {
  icon: React.ElementType; label: string; value: number | string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-3xl border border-bone-200 bg-white p-5 shadow-sm">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-navy-50 text-primary">
        <Icon className="h-6 w-6" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-on-surface-variant">{label}</p>
        <p className="mt-0.5 font-display text-3xl font-extrabold tabular-nums text-on-surface">{value}</p>
      </div>
    </div>
  );
}

const AKSES_CEPAT = [
  { ke: '/dashboard/siswa/ujian', ikon: FileText, judul: 'Daftar Ujian Aktif', teks: 'Ujian yang sedang berjalan dan siap dikerjakan.' },
  { ke: '/dashboard/siswa/riwayat', ikon: ClipboardList, judul: 'Riwayat Nilai', teks: 'Histori nilai dari ujian yang sudah diselesaikan.' },
  { ke: '/dashboard/siswa/riwayat-nilai', ikon: BookOpen, judul: 'Rekap per Mata Pelajaran', teks: 'Nilai rata-rata dan daftar ujian per mapel.' },
];

export default function SiswaDashboard() {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchDashboard = async () => {
    try {
      setIsLoading(true);
      setErrorMsg(null);
      const res = await api.get('/api/siswa/dashboard');
      setData(res);
    } catch (error: any) {
      const msg = error?.message || 'Gagal memuat data dashboard. Periksa koneksi Anda.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchDashboard(); }, []);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-3">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
        <p className="text-sm text-on-surface-variant">Memuat dashboard...</p>
      </div>
    );
  }

  if (errorMsg) return <ErrorState message={errorMsg} onRetry={fetchDashboard} className="h-[60vh]" />;

  const ujianAktifCount = data?.ujianAktif?.length || 0;
  const ujianSelesaiCount = data?.ujianSelesai?.length || 0;

  return (
    <div className="space-y-6">
      {/* Banner sambutan */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-navy-700 via-navy-800 to-navy-950 p-6 text-white sm:p-10">
        <div aria-hidden className="bg-kawung absolute inset-0 text-white opacity-[0.06]" />
        <div className="relative max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-bone-200">Selamat datang kembali</p>
          <h1 className="mt-2 font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">Ringkasan akademis Anda hari ini.</h1>
          {ujianAktifCount > 0 ? (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold ring-1 ring-white/20">
                <Sparkles className="h-4 w-4" />
                {ujianAktifCount} ujian aktif menunggu
              </span>
              <Link
                to="/dashboard/siswa/ujian"
                className="inline-flex items-center gap-1.5 rounded-full bg-bone-100 px-5 py-2 text-sm font-bold text-navy-900 transition-colors hover:bg-white"
              >
                Mulai Sekarang <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <p className="mt-3 text-sm text-white/80">Saat ini tidak ada ujian aktif. Tetap pantau dashboard ini secara berkala.</p>
          )}
        </div>
      </div>

      {/* Kartu angka */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard icon={FileText} label="Ujian Aktif" value={ujianAktifCount} />
        <StatCard icon={ClipboardList} label="Ujian Selesai" value={ujianSelesaiCount} />
        <StatCard icon={TrendingUp} label="Rata-Rata Nilai" value={data?.rataRataNilai || 0} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Akses cepat */}
        <section className="rounded-3xl border border-bone-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="font-display text-xl font-bold text-on-surface">Akses Cepat</h2>
          <p className="mt-0.5 text-sm text-on-surface-variant">Jalan pintas ke ujian dan riwayat.</p>
          <div className="mt-5 space-y-3">
            {AKSES_CEPAT.map(({ ke, ikon: Ikon, judul, teks }) => (
              <Link
                key={ke}
                to={ke}
                className="group flex items-center gap-4 rounded-2xl border border-bone-200 p-4 transition-colors hover:border-primary hover:bg-navy-50"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                  <Ikon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-on-surface">{judul}</h3>
                  <p className="text-sm text-on-surface-variant">{teks}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-on-surface-variant transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>
            ))}
          </div>
        </section>

        {/* Aktivitas terakhir */}
        <section className="rounded-3xl border border-bone-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="font-display text-xl font-bold text-on-surface">Aktivitas Terakhir</h2>
          <p className="mt-0.5 text-sm text-on-surface-variant">Ujian yang baru saja Anda selesaikan.</p>
          {data?.ujianSelesai && data.ujianSelesai.length > 0 ? (
            <div className="mt-3 divide-y divide-bone-200">
              {data.ujianSelesai.slice(0, 3).map((sesi: any) => (
                <Link
                  key={sesi.id}
                  to={`/dashboard/siswa/hasil/${sesi.id}`}
                  className="group flex items-center justify-between gap-3 py-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-on-surface group-hover:text-primary">{sesi.ujian?.judul || '-'}</p>
                    <p className="mt-0.5 text-xs text-on-surface-variant">
                      {new Date(sesi.selesaiAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </p>
                  </div>
                  <ChipNilai nilai={sesi.nilaiAkhir} />
                </Link>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center">
              <ClipboardList className="mx-auto mb-2 h-10 w-10 text-outline-variant" />
              <p className="text-sm text-on-surface-variant">Belum ada ujian yang diselesaikan.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
