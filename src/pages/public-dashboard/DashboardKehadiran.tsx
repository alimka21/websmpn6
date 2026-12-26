import React, { useState, useEffect, useCallback } from 'react';
import {
  CalendarCheck, Users, AlertTriangle, Clock, CheckCircle, RefreshCw,
  ChevronDown, Search,
} from 'lucide-react';
import api from '../../lib/api';
import { ErrorState } from '../../components/ui/ErrorState';
import DashboardPublikLayout, { KARTU, KOLOM, LABEL, TOMBOL, KartuAngka } from './DashboardPublikLayout';

// ── Types ──────────────────────────────────────────────────────────────────────

type FilterMode = 'hari' | 'rentang' | 'semua';

interface SummaryData {
  totalSiswa: number;
  hadir: number;
  sakit: number;
  izin: number;
  alfa: number;
}

interface KehadiranRow {
  siswaId: string;
  nama: string;
  kelasId: string;
  kelas: string;
  hadir: number;
  sakit: number;
  izin: number;
  alfa: number;
  totalHari: number;
  persen: number | null;
  guruPencatat: string | null;
}

interface KelasSummary {
  id: string;
  nama: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

// Tanggal lokal (YYYY-MM-DD); toISOString() memakai UTC sehingga pagi hari masih terbaca kemarin
const today = () => new Date().toLocaleDateString('sv-SE');

const pctColor = (pct: number | null) => {
  if (pct === null) return 'text-ink/60';
  if (pct >= 90) return 'text-green-700';
  if (pct >= 75) return 'text-amber-700';
  return 'text-red-700';
};

// ── Komponen utama ─────────────────────────────────────────────────────────────

export default function DashboardKehadiran() {
  const [mode, setMode]         = useState<FilterMode>('hari');
  const [tanggal, setTanggal]   = useState(today());
  const [dari, setDari]         = useState('');
  const [sampai, setSampai]     = useState('');
  const [kelasId, setKelasId]   = useState('');
  const [search, setSearch]     = useState('');

  const [summary, setSummary]   = useState<SummaryData | null>(null);
  const [rows, setRows]         = useState<KehadiranRow[]>([]);
  const [kelasList, setKelasList] = useState<KelasSummary[]>([]);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [lastFetch, setLastFetch] = useState('');

  // Ambil daftar kelas untuk filter
  useEffect(() => {
    api.get('/api/kelas')
      .then((r: any) => setKelasList(Array.isArray(r) ? r : []))
      .catch(() => {});
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ mode });
      if (mode === 'hari')    params.set('tanggal', tanggal);
      if (mode === 'rentang') { params.set('dari', dari); params.set('sampai', sampai); }
      if (kelasId)            params.set('kelasId', kelasId);

      const r: any = await api.get(`/api/dashboard/kehadiran?${params}`);
      setSummary(r.summary);
      setRows(r.rows || []);
      setLastFetch(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat data kehadiran');
      setSummary(null);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [mode, tanggal, dari, sampai, kelasId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const filteredRows = rows.filter(r =>
    !search || r.nama.toLowerCase().includes(search.toLowerCase()) || r.kelas.toLowerCase().includes(search.toLowerCase())
  );

  const modeLabel: Record<FilterMode, string> = {
    hari: `Hari Ini (${new Date(tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })})`,
    rentang: dari && sampai ? `${dari} s/d ${sampai}` : 'Rentang Tanggal',
    semua: 'Semua Data',
  };

  return (
    <DashboardPublikLayout
      title="Dashboard Kehadiran"
      desc="Rekap hadir, sakit, izin, dan alfa siswa per hari, rentang tanggal, atau keseluruhan."
    >
        {/* ── Filter Bar ── */}
        <div className={`${KARTU} p-5 space-y-4`}>
          {/* Mode selector */}
          <div className="flex flex-wrap gap-2">
            {(['hari', 'rentang', 'semua'] as FilterMode[]).map(m => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                  mode === m
                    ? 'bg-navy-700 text-white'
                    : 'bg-bone-100 text-ink/70 hover:bg-navy-50 hover:text-navy-700'
                }`}
              >
                {m === 'hari' ? 'Hari Ini' : m === 'rentang' ? 'Rentang Tanggal' : 'Semua Data'}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 items-end">
            {/* Input tanggal sesuai mode */}
            {mode === 'hari' && (
              <div className="min-w-0">
                <label className={LABEL}>Tanggal</label>
                <input
                  type="date"
                  value={tanggal}
                  onChange={e => setTanggal(e.target.value)}
                  className={KOLOM}
                />
              </div>
            )}
            {mode === 'rentang' && (
              <>
                <div className="min-w-0">
                  <label className={LABEL}>Dari</label>
                  <input type="date" value={dari} onChange={e => setDari(e.target.value)}
                    className={KOLOM} />
                </div>
                <div className="min-w-0">
                  <label className={LABEL}>Sampai</label>
                  <input type="date" value={sampai} onChange={e => setSampai(e.target.value)}
                    className={KOLOM} />
                </div>
              </>
            )}

            {/* Filter kelas */}
            <div className="min-w-0">
              <label className={LABEL}>Kelas</label>
              <div className="relative">
                <select
                  value={kelasId}
                  onChange={e => setKelasId(e.target.value)}
                  className={`${KOLOM} appearance-none !pr-9`}
                >
                  <option value="">Semua Kelas</option>
                  {kelasList.map(k => (
                    <option key={k.id} value={k.id}>{k.nama}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/60 pointer-events-none" />
              </div>
            </div>

            <button
              onClick={fetchData}
              disabled={loading}
              className={TOMBOL}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Memuat...' : 'Tampilkan'}
            </button>
          </div>
        </div>

        {/* ── Summary Cards ── */}
        {summary && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { label: 'Total Siswa', value: summary.totalSiswa, icon: Users,          warna: 'bg-navy-50 text-navy-700' },
              { label: 'Hadir',       value: summary.hadir,      icon: CheckCircle,     warna: 'bg-green-50 text-green-700' },
              { label: 'Sakit',       value: summary.sakit,      icon: AlertTriangle,   warna: 'bg-amber-50 text-amber-700' },
              { label: 'Izin',        value: summary.izin,       icon: Clock,           warna: 'bg-sky-50 text-sky-700' },
              { label: 'Alfa',        value: summary.alfa,       icon: AlertTriangle,   warna: 'bg-red-50 text-red-700' },
            ].map(k => <KartuAngka key={k.label} {...k} />)}
          </div>
        )}

        {/* ── Tabel ── */}
        <div className={`${KARTU} overflow-hidden`}>
          {/* Header tabel */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-bone-200">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">Rekap Kehadiran Siswa</h2>
              <p className="text-xs text-ink/60 mt-0.5">{modeLabel[mode]}{lastFetch && ` · Diperbarui ${lastFetch}`}</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/60" />
                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Cari nama / kelas..."
                  className={`${KOLOM} !pl-9`}
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="py-16 flex flex-col items-center gap-3 text-ink/60">
              <RefreshCw className="w-7 h-7 animate-spin" />
              <p className="text-sm">Memuat data kehadiran...</p>
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={fetchData} />
          ) : filteredRows.length === 0 ? (
            <div className="py-16 flex flex-col items-center gap-3 text-ink/60">
              <CalendarCheck className="w-10 h-10 opacity-30" />
              <p className="text-sm font-medium">Belum ada data kehadiran</p>
              <p className="text-xs">Coba ubah filter atau pastikan data absensi sudah diinput</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-bone-100 text-ink/60 text-xs font-semibold uppercase tracking-wide">
                    <th className="px-4 py-3 text-left w-10">No</th>
                    <th className="px-4 py-3 text-left">Nama Siswa</th>
                    <th className="px-4 py-3 text-left">Kelas</th>
                    <th className="px-4 py-3 text-center">Hadir</th>
                    <th className="px-4 py-3 text-center">Sakit</th>
                    <th className="px-4 py-3 text-center">Izin</th>
                    <th className="px-4 py-3 text-center">Alfa</th>
                    <th className="px-4 py-3 text-center">Total Hari</th>
                    <th className="px-4 py-3 text-center">% Kehadiran</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-bone-200">
                  {filteredRows.map((row, idx) => (
                    <tr key={row.siswaId} className="hover:bg-bone-50 transition-colors">
                      <td className="px-4 py-3 text-ink/60 text-xs">{idx + 1}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">{row.nama}</p>
                        {row.guruPencatat && (
                          <p className="text-xs text-ink/60 mt-0.5">Dicatat: {row.guruPencatat}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-ink/60">{row.kelas}</td>
                      <td className="px-4 py-3 text-center">
                        <span className="font-semibold text-green-700">{row.hadir}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`font-semibold ${row.sakit > 0 ? 'text-amber-700' : 'text-ink/60'}`}>{row.sakit}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`font-semibold ${row.izin > 0 ? 'text-sky-700' : 'text-ink/60'}`}>{row.izin}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`font-semibold ${row.alfa > 0 ? 'text-red-700' : 'text-ink/60'}`}>{row.alfa}</span>
                      </td>
                      <td className="px-4 py-3 text-center text-ink font-medium">{row.totalHari}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`font-bold text-base ${pctColor(row.persen)}`}>
                          {row.persen !== null ? `${row.persen}%` : '—'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {filteredRows.length > 0 && (
            <div className="px-5 py-3 border-t border-bone-200 text-xs text-ink/60">
              Menampilkan {filteredRows.length} siswa
            </div>
          )}
        </div>
    </DashboardPublikLayout>
  );
}
