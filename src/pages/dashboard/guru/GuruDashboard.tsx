import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import {
  Users, FileText, CheckCircle2, Clock, PlusCircle, AlertTriangle,
  ArrowRight, RefreshCw,
} from 'lucide-react';
import api from '../../../lib/api';
import { formatDate } from '../../../lib/utils';
import { PantauPelanggaran } from '../../../components/PantauPelanggaran';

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

export default function GuruDashboard() {
  const [stats, setStats] = useState<any>(null);
  const [ujianMendatang, setUjianMendatang] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError('');
      const [statsRes, ujianRes] = await Promise.all([
        api.get('/api/guru/stats'),
        // Endpoint paginated — widget "ujian mendatang" cukup 100 terbaru utk filter waktu.
        api.get('/api/guru/ujian?limit=100'),
      ]);

      setStats(statsRes);

      const now = new Date();
      const ujianList = ujianRes?.data ?? [];
      const mendatang = ujianList
        .filter((u: any) => new Date(u.tanggalMulai) > now)
        .sort((a: any, b: any) => new Date(a.tanggalMulai).getTime() - new Date(b.tanggalMulai).getTime())
        .slice(0, 3);
      setUjianMendatang(mendatang);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data dashboard');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  if (isLoading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
          <p className="text-on-surface-variant font-medium">Memuat ringkasan...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-error-container border border-error/20 text-error rounded-xl p-5 flex items-start gap-3">
        <AlertTriangle className="w-6 h-6 shrink-0" />
        <div className="flex-1">
          <h3 className="font-bold text-base">Gagal memuat data</h3>
          <p className="text-sm text-on-surface">{error}</p>
          <Button onClick={fetchData} variant="outline" size="sm" className="mt-3 gap-2">
            <RefreshCw className="w-3.5 h-3.5" /> Muat Ulang
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-navy-700 via-navy-800 to-navy-950 p-6 text-white sm:p-10">
        <div aria-hidden className="bg-kawung absolute inset-0 text-white opacity-[0.06]" />
        <div className="relative flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-4xl">Ringkasan Mengajar</h1>
            <p className="mt-2 text-white/80">Aktivitas ujian dan performa kelas Anda.</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/dashboard/guru/ujian/baru')}
            className="inline-flex items-center gap-2 rounded-full bg-bone-100 px-5 py-2.5 text-sm font-bold text-navy-900 transition-colors hover:bg-white"
          >
            <PlusCircle className="h-4 w-4" /> Buat Ujian Baru
          </button>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={FileText}     label="Total Ujian"   value={stats?.totalUjian || 0} />
        <StatCard icon={Users}        label="Siswa Anda"    value={stats?.totalSiswa || 0} />
        <StatCard icon={CheckCircle2} label="Rataan Nilai"  value={stats?.rataRataNilai || 0} />
        <StatCard icon={Clock}        label="Ujian Aktif"   value={stats?.ujianAktif || 0} />
      </div>

      {/* Detail row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ujian Mendatang */}
        <div className="min-w-0 lg:col-span-2 bg-white border border-bone-200 rounded-3xl shadow-sm">
          <div className="px-6 py-5 border-b border-bone-200">
            <h2 className="font-display text-xl font-bold text-on-surface">Ujian Mendatang</h2>
            <p className="text-sm text-on-surface-variant mt-0.5">Jadwal ujian yang akan datang dalam waktu dekat.</p>
          </div>
          <div className="p-6">
            {ujianMendatang.length === 0 ? (
              <div className="py-10 text-center border-2 border-dashed border-bone-200 rounded-xl">
                <Clock className="w-10 h-10 mx-auto text-outline mb-2" />
                <p className="text-on-surface font-medium">Tidak ada ujian mendatang</p>
                <p className="text-sm text-on-surface-variant mt-1">
                  Semua ujian sedang berjalan atau sudah selesai.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {ujianMendatang.map((ujian) => (
                  <div
                    key={ujian.id}
                    className="flex flex-col sm:flex-row gap-4 p-4 rounded-xl border border-bone-200 bg-bone-50 hover:bg-surface-container transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h3 className="font-bold text-on-surface">{ujian.judul}</h3>
                        {ujian.tipeUjian && (
                          <Badge variant="outline" className="text-xs uppercase tracking-wider">
                            {String(ujian.tipeUjian).replace(/_/g, ' ')}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-on-surface-variant mb-2">{ujian.mataPelajaran}</p>
                      <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-on-surface-variant">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {ujian.durasi} menit
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {ujian.kelas?.map((k: any) => k.kelas?.nama).filter(Boolean).join(', ') || '-'}
                        </span>
                      </div>
                    </div>
                    <div className="text-left sm:text-right flex sm:flex-col justify-between sm:justify-start gap-2">
                      <span className="text-xs font-bold text-primary bg-navy-50 px-2.5 py-1 rounded-lg w-fit">
                        {formatDate(ujian.tanggalMulai, 'datetime')}
                      </span>
                      <button
                        onClick={() => navigate(`/dashboard/guru/ujian/${ujian.id}/soal`)}
                        className="text-xs font-bold text-primary inline-flex items-center gap-1 hover:underline"
                      >
                        Kelola Soal <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <PantauPelanggaran />
      </div>
    </div>
  );
}
