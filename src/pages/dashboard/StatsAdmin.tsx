import React, { useState, useEffect } from 'react';
import { Users, GraduationCap, FileText, Newspaper } from 'lucide-react';
import api from '../../lib/api';
import { ErrorState } from '../../components/ui/ErrorState';

interface Stats {
  totalSiswa: number;
  totalGuru: number;
  totalAlumni: number;
  totalUjian: number;
  totalBerita: number;
}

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

export default function StatsAdmin() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchStats = async () => {
    try {
      setIsLoading(true);
      setErrorMsg(null);
      setStats(await api.get('/api/admin/stats'));
    } catch (error: any) {
      setErrorMsg(error?.message || 'Gagal memuat statistik');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchStats(); }, []);

  if (errorMsg) return <ErrorState message={errorMsg} onRetry={fetchStats} className="h-[60vh]" />;

  if (isLoading || !stats) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
        <p className="text-sm text-on-surface-variant">Memuat statistik...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-on-surface">Statistik Global</h1>
        <p className="text-on-surface-variant mt-1">Ringkasan data seluruh entitas di sistem ini.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users}         label="Total Siswa"       value={stats.totalSiswa} />
        <StatCard icon={GraduationCap} label="Total Guru"        value={stats.totalGuru} />
        {/* ALUMNI_HIDDEN: <StatCard icon={GraduationCap} label="Total Alumni" value={stats.totalAlumni} /> */}
        <StatCard icon={FileText}      label="Total Ujian CBT"   value={stats.totalUjian} />
        <StatCard icon={Newspaper}     label="Total Berita"      value={stats.totalBerita} />
      </div>
    </div>
  );
}
