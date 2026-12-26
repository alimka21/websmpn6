import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck, Star, AlertTriangle, TrendingUp, TrendingDown, Search,
  Loader2, RefreshCw,
} from 'lucide-react';
import api from '../../lib/api';
import { ErrorState } from '../../components/ui/ErrorState';
import DashboardPublikLayout, { KARTU, KOLOM, LABEL, TOMBOL, KartuAngka } from './DashboardPublikLayout';

// ── Types ──────────────────────────────────────────────────────────────────────

interface KelasMeta { id: string; nama: string }

interface SiswaRekap {
  siswaId: string
  nama: string
  kelas: string
  totalKebaikan: number
  totalPelanggaran: number
  neto: number
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function NetoChip({ neto }: { neto: number }) {
  if (neto > 0) return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-green-50 text-green-700 rounded-lg text-xs font-bold">
      <TrendingUp className="w-3 h-3" /> +{neto}
    </span>
  );
  if (neto < 0) return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 text-red-700 rounded-lg text-xs font-bold">
      <TrendingDown className="w-3 h-3" /> {neto}
    </span>
  );
  return <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-bone-100 text-ink/60 rounded-lg text-xs font-bold">0</span>;
}

// ── Komponen ───────────────────────────────────────────────────────────────────

export default function DashboardPotensi() {
  const [kelasList, setKelasList]   = useState<KelasMeta[]>([]);
  const [data, setData]             = useState<SiswaRekap[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');

  // Filter state
  const [dari, setDari]             = useState('');
  const [sampai, setSampai]         = useState('');
  const [kelasId, setKelasId]       = useState('');
  const [filter, setFilter]         = useState<'semua' | 'positif' | 'negatif'>('semua');
  const [search, setSearch]         = useState('');

  useEffect(() => {
    api.get('/api/kelas').then((r: any) => setKelasList(Array.isArray(r) ? r : [])).catch(() => {});
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (dari)    params.set('dari', dari);
      if (sampai)  params.set('sampai', sampai);
      if (kelasId) params.set('kelasId', kelasId);
      if (filter !== 'semua') params.set('filter', filter);
      const r: any = await api.get(`/api/dashboard/potensi?${params.toString()}`);
      setData(Array.isArray(r) ? r : []);
    } catch {
      setError('Gagal memuat data. Coba lagi.');
    } finally {
      setLoading(false);
    }
  }, [dari, sampai, kelasId, filter]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const displayed = data.filter(row =>
    !search || row.nama.toLowerCase().includes(search.toLowerCase())
  );

  const totalPositif    = data.filter(r => r.neto > 0).length;
  const totalNegatif    = data.filter(r => r.neto < 0).length;
  const rerataNeto      = data.length > 0 ? Math.round(data.reduce((s, r) => s + r.neto, 0) / data.length) : 0;
  const topSiswa        = data.length > 0 ? data[0] : null;

  return (
    <DashboardPublikLayout
      title="Dashboard Potensi"
      desc="Rekap poin kebaikan dan pelanggaran siswa. Neto adalah selisih keduanya."
    >
        {/* ── Filter ── */}
        <div className={`${KARTU} p-5 space-y-4`}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="min-w-0">
              <label className={LABEL}>Dari Tanggal</label>
              <input
                type="date"
                value={dari}
                onChange={e => setDari(e.target.value)}
                className={KOLOM}
              />
            </div>
            <div className="min-w-0">
              <label className={LABEL}>Sampai Tanggal</label>
              <input
                type="date"
                value={sampai}
                onChange={e => setSampai(e.target.value)}
                className={KOLOM}
              />
            </div>
            <div className="min-w-0">
              <label className={LABEL}>Kelas</label>
              <select
                value={kelasId}
                onChange={e => setKelasId(e.target.value)}
                className={KOLOM}
              >
                <option value="">Semua Kelas</option>
                {kelasList.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
              </select>
            </div>
            <div className="min-w-0">
              <label className={LABEL}>Filter Neto</label>
              <select
                value={filter}
                onChange={e => setFilter(e.target.value as any)}
                className={KOLOM}
              >
                <option value="semua">Semua</option>
                <option value="positif">Positif (neto &gt; 0)</option>
                <option value="negatif">Negatif (neto &lt; 0)</option>
              </select>
            </div>
          </div>

          {/* Search + Reset */}
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/60" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Cari nama siswa..."
                className={`${KOLOM} !pl-9`}
              />
            </div>
            <button
              onClick={() => { setDari(''); setSampai(''); setKelasId(''); setFilter('semua'); setSearch(''); }}
              className="rounded-full border border-bone-300 px-5 py-2.5 text-sm font-semibold text-ink/70 transition hover:bg-bone-100"
            >
              Reset
            </button>
          </div>
        </div>

        {/* ── Summary Cards ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total Siswa',    value: data.length,   warna: 'bg-navy-50 text-navy-700',  icon: ShieldCheck },
            { label: 'Poin Positif',   value: totalPositif,  warna: 'bg-green-50 text-green-700', icon: TrendingUp },
            { label: 'Poin Negatif',   value: totalNegatif,  warna: 'bg-red-50   text-red-700',   icon: TrendingDown },
            { label: 'Rata-rata Neto', value: rerataNeto,    warna: 'bg-bone-100 text-ink', icon: Star },
          ].map(k => <KartuAngka key={k.label} {...k} />)}
        </div>

        {/* ── Top Siswa ── */}
        {topSiswa && (
          <div className="flex items-center gap-4 rounded-3xl bg-gradient-to-r from-navy-700 to-navy-950 p-5 text-white">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-bone-200 text-ink">
              <Star className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-bone-300 uppercase tracking-wider">Poin Neto Tertinggi</p>
              <p className="font-display text-lg font-bold">{topSiswa.nama} <span className="text-white/70 font-medium">({topSiswa.kelas})</span></p>
              <p className="text-sm text-white/80">Neto: <strong className="text-white">{topSiswa.neto > 0 ? '+' : ''}{topSiswa.neto}</strong> · Kebaikan: {topSiswa.totalKebaikan} · Pelanggaran: {topSiswa.totalPelanggaran}</p>
            </div>
          </div>
        )}

        {/* ── Tabel ── */}
        <div className={`${KARTU} overflow-hidden`}>
          <div className="flex items-center justify-between px-5 py-4 border-b border-bone-200">
            <h3 className="font-display text-lg font-bold text-ink">
              Rekapitulasi Potensi Siswa
              {displayed.length !== data.length && <span className="ml-2 text-ink/60 font-normal">({displayed.length} dari {data.length})</span>}
            </h3>
            <button
              onClick={fetchData}
              disabled={loading}
              className="p-1.5 rounded-lg text-ink/60 hover:bg-bone-100 transition-colors disabled:opacity-50"
              title="Muat ulang"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20 gap-3 text-ink/60">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Memuat data...</span>
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={fetchData} />
          ) : displayed.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-ink/60">
              <ShieldCheck className="w-10 h-10 opacity-30" />
              <p className="text-sm font-medium">Belum ada data potensi</p>
              <Link to="/lapor" className={TOMBOL}>
                Buat Laporan
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-bone-100">
                    <th className="px-4 py-3 text-left text-xs font-bold text-ink/60 uppercase tracking-wider">No</th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-ink/60 uppercase tracking-wider">Nama Siswa</th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-ink/60 uppercase tracking-wider">Kelas</th>
                    <th className="px-4 py-3 text-center text-xs font-bold text-green-700 uppercase tracking-wider">
                      <span className="flex items-center justify-center gap-1"><Star className="w-3.5 h-3.5" /> Kebaikan</span>
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-bold text-red-700 uppercase tracking-wider">
                      <span className="flex items-center justify-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Pelanggaran</span>
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-bold text-ink/60 uppercase tracking-wider">Neto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-bone-200">
                  {displayed.map((row, i) => (
                    <tr key={row.siswaId} className="hover:bg-bone-50 transition-colors">
                      <td className="px-4 py-3.5 text-ink/60 font-medium">{i + 1}</td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-ink">{row.nama}</p>
                      </td>
                      <td className="px-4 py-3.5 text-ink/60">{row.kelas}</td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-green-50 text-green-700 rounded-lg text-xs font-bold">
                          <Star className="w-3 h-3" /> {row.totalKebaikan}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 text-red-700 rounded-lg text-xs font-bold">
                          <AlertTriangle className="w-3 h-3" /> {row.totalPelanggaran}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <NetoChip neto={row.neto} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
    </DashboardPublikLayout>
  );
}
