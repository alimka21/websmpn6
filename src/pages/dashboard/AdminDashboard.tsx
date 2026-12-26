import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users, GraduationCap, FileText, Newspaper, Shield,
  Settings, ArrowRight, RefreshCw, Activity, History, Star, ClipboardList,
} from 'lucide-react';
import api from '../../lib/api';
import { toast } from 'sonner';
import { ErrorState } from '../../components/ui/ErrorState';
import { PantauPelanggaran } from '../../components/PantauPelanggaran';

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

function QuickLinkCard({ icon: Icon, title, desc, href }: {
  icon: React.ElementType; title: string; desc: string; href: string;
}) {
  return (
    <Link
      to={href}
      className="group bg-white border border-bone-200 rounded-3xl p-5 hover:border-primary hover:shadow-sm transition-all"
    >
      <div className={`w-10 h-10 bg-navy-50 text-primary rounded-xl flex items-center justify-center mb-3 group-hover:bg-primary group-hover:text-on-primary transition-colors`}>
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="font-bold text-on-surface group-hover:text-primary transition-colors">{title}</h3>
      <p className="text-sm text-on-surface-variant mt-1 mb-3">{desc}</p>
      <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-primary">
        Buka <ArrowRight className="w-3 h-3" />
      </span>
    </Link>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const navigate = useNavigate();

  const fetchStats = async (silent = false) => {
    try {
      if (silent) setIsRefreshing(true);
      else setIsLoading(true);
      setErrorMsg(null);
      const res = await api.get('/api/admin/stats');
      setStats(res);
      if (silent) toast.success('Data berhasil diperbarui');
    } catch (err: any) {
      const msg = err?.message || 'Gagal memuat statistik. Periksa koneksi Anda.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => { fetchStats(); }, []);

  if (isLoading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
          <p className="text-sm text-on-surface-variant">Memuat dashboard...</p>
        </div>
      </div>
    );
  }

  if (errorMsg) return <ErrorState message={errorMsg} onRetry={() => fetchStats()} className="h-[60vh]" />;

  return (
    <div className="space-y-6">

      {/* Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-navy-700 via-navy-800 to-navy-950 p-6 text-white sm:p-10">
        <div aria-hidden className="bg-kawung absolute inset-0 text-white opacity-[0.06]" />
        <div className="relative flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-4xl">Selamat Datang, Admin!</h1>
            <p className="mt-2 max-w-lg text-white/80">Pantau ujian, presensi, dan data sekolah dari satu tempat.</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/dashboard/admin/activity')}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-bone-100 px-5 py-2.5 text-sm font-bold text-navy-900 transition-colors hover:bg-white"
          >
            <Activity className="h-4 w-4" /> Lihat Aktivitas Terbaru
          </button>
        </div>
      </div>

      {/* ── Ikhtisar Sistem ─────────────────────────────────── */}
      <div>
        <div className="flex items-end justify-between mb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-on-surface">Ikhtisar Sistem</h2>
            <p className="text-sm text-on-surface-variant mt-0.5">
              Statistik dan akses cepat menuju modul operasional.
            </p>
          </div>
          <button
            onClick={() => fetchStats(true)}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-navy-900 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Perbarui Data
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            icon={Users}
            label="Total Siswa"
            value={stats?.totalSiswa || 0}
          />
          <StatCard
            icon={GraduationCap}
            label="Total Guru"
            value={stats?.totalGuru || 0}
          />
          <StatCard
            icon={FileText}
            label="Bank Ujian"
            value={stats?.totalUjian || 0}
          />
          <StatCard
            icon={Newspaper}
            label="Artikel Berita"
            value={stats?.totalBerita || 0}
          />
        </div>
      </div>

      <PantauPelanggaran tampilkanGuru />

      {/* ── Panel Manajemen Cepat ────────────────────────────── */}
      <div className="bg-white border border-bone-200 rounded-3xl p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-1">
          <Shield className="w-5 h-5 text-primary" />
          <h2 className="font-display text-lg font-bold text-on-surface">Panel Manajemen Cepat</h2>
        </div>
        <p className="text-sm text-on-surface-variant mb-5">Akses cepat ke modul administrasi sistem.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <QuickLinkCard
            icon={Users}
            title="Kelola Pengguna"
            desc="Atur akun Siswa, Guru, dan Admin"
            href="/dashboard/admin/users"
          />
          <QuickLinkCard
            icon={History}
            title="Log Aktivitas"
            desc="Pantau aktivitas terbaru guru dan siswa"
            href="/dashboard/admin/activity"
          />
          <QuickLinkCard
            icon={Newspaper}
            title="Portal Berita"
            desc="Tulis pengumuman dan artikel berita"
            href="/dashboard/admin/cms"
          />
          <QuickLinkCard
            icon={Settings}
            title="Pengaturan Situs"
            desc="Konfigurasi nama, logo, kontak, dan sosial media"
            href="/dashboard/admin/site"
          />
          <QuickLinkCard
            icon={Star}
            title="Potensi Siswa"
            desc="Kelola jenis kebaikan, pelanggaran, dan rekap laporan"
            href="/dashboard/admin/potensi"
          />
          <QuickLinkCard
            icon={ClipboardList}
            title="Manajemen Ujian"
            desc="Pantau daftar ujian dan tugas dari semua guru"
            href="/dashboard/admin/ujian"
          />
        </div>
      </div>

    </div>
  );
}
