import React, { useState, useEffect, useCallback } from 'react';
import {
  ClipboardList, Download, Loader2, RefreshCw, Search, ChevronDown,
} from 'lucide-react';
import api from '../../lib/api';
import { toast } from 'sonner';
import { ErrorState } from '../../components/ui/ErrorState';
import DashboardPublikLayout, { KARTU, KOLOM, LABEL } from './DashboardPublikLayout';

// ── Types ──────────────────────────────────────────────────────────────────────

interface KelasMeta { id: string; nama: string }

interface ColMeta {
  colKey: string; judul: string; jenis: string;
  materi: string; mataPelajaran: string; guruNama: string; sumber: 'ujian' | 'manual';
}

interface RowData {
  siswaId: string; nama: string; kelas: string;
  nilai: Record<string, number | null>;
  keterangan: 'Lengkap' | 'Kurang Lengkap';
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function nilaiColor(n: number | null): string {
  if (n === null) return 'text-ink/60';
  if (n >= 75)   return 'text-green-700 font-bold';
  if (n >= 60)   return 'text-amber-700 font-bold';
  return 'text-red-700 font-bold';
}

// ── Komponen ───────────────────────────────────────────────────────────────────

export default function DashboardTugas() {
  const [kelasList, setKelasList]         = useState<KelasMeta[]>([]);
  const [mapelList, setMapelList]         = useState<string[]>([]);
  const [columns, setColumns]             = useState<ColMeta[]>([]);
  const [rows, setRows]                   = useState<RowData[]>([]);
  const [loading, setLoading]             = useState(false);
  const [error, setError]                 = useState('');
  const [exporting, setExporting]         = useState(false);

  const [kelasId, setKelasId]             = useState('');
  const [mataPelajaran, setMataPelajaran] = useState('');
  const [filter, setFilter]               = useState<'semua' | 'lengkap' | 'kurang'>('semua');
  const [search, setSearch]               = useState('');

  useEffect(() => {
    api.get('/api/kelas').then((r: any) => setKelasList(Array.isArray(r) ? r : [])).catch(() => {});
  }, []);

  // Load mata pelajaran saat kelas berubah
  useEffect(() => {
    setMapelList([]); setMataPelajaran('');
    if (!kelasId) return;
    api.get(`/api/dashboard/tugas/mata-pelajaran?kelasId=${kelasId}`)
      .then((r: any) => setMapelList(Array.isArray(r) ? r : []))
      .catch(() => {});
  }, [kelasId]);

  const fetchData = useCallback(async () => {
    if (!kelasId) { setColumns([]); setRows([]); return; }
    setLoading(true); setError('');
    try {
      const p = new URLSearchParams({ kelasId });
      if (mataPelajaran) p.set('mataPelajaran', mataPelajaran);
      if (filter !== 'semua') p.set('filter', filter);
      const r: any = await api.get(`/api/dashboard/tugas?${p.toString()}`);
      setColumns(r.columns || []);
      setRows(r.rows || []);
    } catch { setError('Gagal memuat data. Coba lagi.'); }
    finally { setLoading(false); }
  }, [kelasId, mataPelajaran, filter]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const displayed = rows.filter(r =>
    !search || r.nama.toLowerCase().includes(search.toLowerCase())
  );

  const handleExportExcel = async () => {
    if (!kelasId) return;
    setExporting(true);
    try {
      const p = new URLSearchParams({ kelasId });
      if (mataPelajaran) p.set('mataPelajaran', mataPelajaran);
      if (filter !== 'semua') p.set('filter', filter);
      const blob = await api.getBlob(`/api/dashboard/tugas/export-excel?${p.toString()}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url;
      a.download = `rekap-nilai-${kelasList.find(k => k.id === kelasId)?.nama || 'kelas'}.xlsx`;
      a.click(); URL.revokeObjectURL(url);
    } catch (err: any) { toast.error(err?.message || 'Gagal mengunduh Excel'); }
    finally { setExporting(false); }
  };

  const totalLengkap = rows.filter(r => r.keterangan === 'Lengkap').length;

  return (
    <DashboardPublikLayout
      title="Dashboard Tugas & Nilai"
      desc="Rekap nilai ujian dan tugas siswa per kelas dan mata pelajaran."
    >
        {/* ── Filter ── */}
        <div className={`${KARTU} p-5 space-y-4`}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="min-w-0">
              <label className={LABEL}>Kelas <span className="text-error">*</span></label>
              <div className="relative">
                <select value={kelasId} onChange={e => setKelasId(e.target.value)}
                  className={`${KOLOM} appearance-none`}>
                  <option value="">-- Pilih Kelas --</option>
                  {kelasList.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/60 pointer-events-none" />
              </div>
            </div>
            <div className="min-w-0">
              <label className={LABEL}>Mata Pelajaran</label>
              <div className="relative">
                <select value={mataPelajaran} onChange={e => setMataPelajaran(e.target.value)}
                  disabled={!kelasId}
                  className={`${KOLOM} appearance-none`}>
                  <option value="">Semua Mapel</option>
                  {mapelList.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/60 pointer-events-none" />
              </div>
            </div>
            <div className="min-w-0">
              <label className={LABEL}>Tampilkan</label>
              <div className="relative">
                <select value={filter} onChange={e => setFilter(e.target.value as any)}
                  className={`${KOLOM} appearance-none`}>
                  <option value="semua">Semua Siswa</option>
                  <option value="lengkap">Lengkap</option>
                  <option value="kurang">Kurang Lengkap</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/60 pointer-events-none" />
              </div>
            </div>
            <div className="min-w-0">
              <label className={LABEL}>Cari Siswa</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink/60" />
                <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Nama siswa..."
                  className={`${KOLOM} !pl-9`} />
              </div>
            </div>
          </div>

          {kelasId && rows.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-ink/60">
                {totalLengkap} dari {rows.length} siswa lengkap
                <span className="ml-2 inline-block w-20 h-1.5 bg-bone-100 rounded-full overflow-hidden">
                  <span className="block h-full bg-navy-700 rounded-full" style={{ width: `${Math.round(totalLengkap / rows.length * 100)}%` }} />
                </span>
              </p>
              <button onClick={handleExportExcel} disabled={exporting}
                className="flex items-center gap-2 px-4 py-2 bg-green-700 text-white rounded-full text-sm font-semibold hover:bg-green-800 disabled:opacity-50 transition-colors">
                {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                Export Excel
              </button>
            </div>
          )}
        </div>

        {/* ── Belum pilih kelas ── */}
        {!kelasId && (
          <div className={`${KARTU} flex flex-col items-center justify-center gap-3 px-6 py-20 text-center text-ink/60`}>
            <ClipboardList className="w-12 h-12 opacity-30" />
            <p className="font-medium">Pilih kelas untuk melihat data nilai</p>
            <p className="text-sm">Data nilai ujian dan tugas akan muncul setelah kelas dipilih</p>
          </div>
        )}

        {/* ── Loading ── */}
        {kelasId && loading && (
          <div className={`${KARTU} flex items-center justify-center gap-3 py-20 text-ink/60`}>
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Memuat data...</span>
          </div>
        )}

        {/* ── Error ── */}
        {kelasId && !loading && error && (
          <div className={KARTU}><ErrorState message={error} onRetry={fetchData} /></div>
        )}

        {/* ── Empty ── */}
        {kelasId && !loading && !error && columns.length === 0 && (
          <div className={`${KARTU} flex flex-col items-center justify-center gap-3 px-6 py-20 text-center text-ink/60`}>
            <ClipboardList className="w-10 h-10 opacity-30" />
            <p className="text-sm font-medium">Belum ada data nilai untuk kelas ini</p>
            <p className="text-xs">Guru perlu mengaktifkan "Masukkan ke Dashboard" pada ujian, atau menambah kolom nilai manual</p>
          </div>
        )}

        {/* ── Tabel ── */}
        {kelasId && !loading && !error && columns.length > 0 && (
          <div className={`${KARTU} overflow-hidden`}>
            <div className="flex items-center justify-between px-5 py-3 border-b border-bone-200">
              <h3 className="font-display text-lg font-bold text-ink flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-navy-700" />
                Rekap Nilai
                {displayed.length !== rows.length && (
                  <span className="ml-1 text-ink/60 font-normal text-xs">({displayed.length}/{rows.length})</span>
                )}
              </h3>
              <button onClick={fetchData} disabled={loading}
                className="p-1.5 rounded-lg text-ink/60 hover:bg-bone-100 transition-colors disabled:opacity-50" title="Muat ulang">
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  {/* Row 1 — judul kolom */}
                  <tr className="bg-bone-100">
                    <th className="px-4 py-2.5 text-left text-xs font-bold text-ink/60 uppercase tracking-wider sticky left-0 bg-bone-100 z-10 min-w-[40px]">No</th>
                    <th className="px-4 py-2.5 text-left text-xs font-bold text-ink/60 uppercase tracking-wider sticky left-10 bg-bone-100 z-10 min-w-[160px]">Nama Siswa</th>
                    <th className="px-4 py-2.5 text-left text-xs font-bold text-ink/60 uppercase tracking-wider min-w-[80px]">Kelas</th>
                    {columns.map(col => (
                      <th key={col.colKey} className="px-3 py-2.5 text-center min-w-[110px] border-l border-bone-200">
                        <div className="font-bold text-ink text-xs leading-tight">{col.judul}</div>
                        <div className={`text-xs mt-0.5 font-semibold ${col.sumber === 'ujian' ? 'text-navy-700' : 'text-ink/60'}`}>
                          {col.sumber === 'ujian' ? '◉ Ujian' : '◎ Manual'}
                        </div>
                        <div className="text-xs text-ink/60 mt-0.5 font-normal">{col.guruNama}</div>
                      </th>
                    ))}
                    <th className="px-4 py-2.5 text-center text-xs font-bold text-ink/60 uppercase tracking-wider min-w-[110px]">Keterangan</th>
                  </tr>
                  {/* Row 2 — sub-header (jenis • materi) */}
                  <tr className="bg-bone-50 border-b border-bone-200">
                    <td colSpan={2} className="sticky left-0 z-10 bg-bone-50" />
                    <td />
                    {columns.map(col => (
                      <td key={col.colKey} className="px-3 py-1.5 text-center border-l border-bone-200">
                        <span className="text-xs text-ink/60 font-medium">
                          {col.jenis}{col.materi ? ` • ${col.materi}` : ''}
                        </span>
                      </td>
                    ))}
                    <td />
                  </tr>
                </thead>
                <tbody className="divide-y divide-bone-200">
                  {displayed.map((row, i) => (
                    <tr key={row.siswaId}
                      className={`transition-colors hover:bg-bone-100 ${row.keterangan === 'Kurang Lengkap' ? 'bg-amber-50' : 'bg-white'}`}>
                      <td className="px-4 py-3 text-ink/60 text-sm sticky left-0 bg-inherit z-10">{i + 1}</td>
                      <td className="px-4 py-3 sticky left-10 bg-inherit z-10">
                        <p className="font-semibold text-ink text-sm">{row.nama}</p>
                      </td>
                      <td className="px-4 py-3 text-ink/60 text-sm">{row.kelas}</td>
                      {columns.map(col => {
                        const v = row.nilai[col.colKey];
                        return (
                          <td key={col.colKey} className="px-3 py-3 text-center border-l border-bone-200">
                            <span className={`text-sm ${nilaiColor(v)}`}>
                              {v === null ? <span className="text-ink/60 opacity-40">—</span> : v}
                            </span>
                          </td>
                        );
                      })}
                      <td className="px-4 py-3 text-center">
                        {row.keterangan === 'Lengkap'
                          ? <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-700 rounded-lg text-xs font-semibold">✓ Lengkap</span>
                          : <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-700 rounded-lg text-xs font-semibold">⚠ Kurang</span>
                        }
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
    </DashboardPublikLayout>
  );
}
