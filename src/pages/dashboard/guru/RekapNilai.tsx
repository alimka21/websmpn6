import { toast } from 'sonner';
import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ujianKeys, fetchGuruUjianList, fetchGuruRekap } from '../../../lib/queries/ujian';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/ui/button';
import { Select } from '../../../components/ui/select';
import { Badge } from '../../../components/ui/badge';
import { Search, Download, AlertTriangle, X, ChevronUp, ChevronDown, CheckCircle2, XCircle, MinusCircle, PenLine, RotateCcw } from 'lucide-react';
import { IzinkanPerangkat } from '../../../components/IzinkanPerangkat';
import api from '../../../lib/api';
import { useModalA11y } from '../../../hooks/useModalA11y';
import { ChipNilai } from '../../../components/Nilai';
import { DaftarKejadian } from '../../../components/PantauPelanggaran';
import { hanyaDicatat } from '../../../lib/pelanggaranUjian';

export default function RekapNilai() {
  const [searchParams] = useSearchParams();
  const preselectedId = searchParams.get('ujianId');

  const queryClient = useQueryClient();
  const [selectedUjian, setSelectedUjian] = useState<string>('');
  const [isExporting, setIsExporting] = useState<'xlsx' | 'pdf' | null>(null);
  const [filterKelas, setFilterKelas] = useState<string>('');

  // Sort
  const [sortField, setSortField] = useState<string>('nilaiAkhir');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Detail modal
  const [detailSesiId, setDetailSesiId] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<any | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const detailModalRef = useModalA11y<HTMLDivElement>(detailSesiId !== null, () => setDetailSesiId(null));

  // Reset confirm
  const [resetTarget, setResetTarget] = useState<{ sesiId: string; nama: string; nis: string } | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const resetModalRef = useModalA11y<HTMLDivElement>(resetTarget !== null, () => setResetTarget(null));

  const handleResetSesi = async () => {
    if (!resetTarget || !selectedUjian) return;
    try {
      setIsResetting(true);
      const res = await api.delete(`/api/guru/ujian/${selectedUjian}/sesi/${resetTarget.sesiId}`);
      toast.success(res?.message || `Sesi siswa "${resetTarget.nama}" berhasil di-reset`);
      setResetTarget(null);
      // Refresh rekap
      queryClient.invalidateQueries({ queryKey: ujianKeys.guruRekap(selectedUjian) });
    } catch (err: any) {
      toast.error(err.message || 'Gagal reset sesi siswa');
    } finally {
      setIsResetting(false);
    }
  };

  const { data: ujianListRaw = [] } = useQuery<any[]>({
    queryKey: ujianKeys.guruList(),
    queryFn: fetchGuruUjianList,
  });

  const ujianList = useMemo(
    () => ujianListRaw.filter((u: any) => new Date() >= new Date(u.tanggalMulai)),
    [ujianListRaw],
  );

  // Inisialisasi selectedUjian saat data pertama kali tersedia
  useEffect(() => {
    if (ujianList.length > 0 && !selectedUjian) {
      const targetId = preselectedId && ujianList.some((u: any) => u.id === preselectedId)
        ? preselectedId
        : ujianList[0].id;
      setSelectedUjian(targetId);
    }
  }, [ujianList]);

  // Reset filter kelas saat ujian berganti
  useEffect(() => { setFilterKelas(''); }, [selectedUjian]);

  const { data: rekapData = null, isLoading } = useQuery({
    queryKey: ujianKeys.guruRekap(selectedUjian),
    queryFn: () => fetchGuruRekap(selectedUjian),
    enabled: !!selectedUjian,
    // Selama ujian berjalan, status dan pelanggaran siswa ikut terbaru.
    refetchInterval: 20_000,
  });

  const durasiMenit = (mulaiAt: string | null, selesaiAt: string | null): number | null => {
    if (!mulaiAt || !selesaiAt) return null;
    return Math.round((new Date(selesaiAt).getTime() - new Date(mulaiAt).getTime()) / 60000);
  };

  const fmtWaktu = (dt: string | null) => {
    if (!dt) return '—';
    return new Date(dt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir(field === 'nilaiAkhir' ? 'desc' : 'asc');
    }
  };

  const sortedData = Array.isArray(rekapData) ? [...rekapData].sort((a, b) => {
    const mul = sortDir === 'asc' ? 1 : -1;
    const INF = sortDir === 'asc' ? Infinity : -Infinity;
    if (sortField === 'nama') return ((a.siswa?.nama ?? '') as string).localeCompare(b.siswa?.nama ?? '') * mul;
    if (sortField === 'kelas') return ((a.siswa?.kelas?.nama ?? '') as string).localeCompare(b.siswa?.kelas?.nama ?? '') * mul;
    if (sortField === 'status') return (a.status as string).localeCompare(b.status) * mul;
    if (sortField === 'mulaiAt') return ((a.mulaiAt ? new Date(a.mulaiAt).getTime() : INF) - (b.mulaiAt ? new Date(b.mulaiAt).getTime() : INF)) * mul;
    if (sortField === 'selesaiAt') return ((a.selesaiAt ? new Date(a.selesaiAt).getTime() : INF) - (b.selesaiAt ? new Date(b.selesaiAt).getTime() : INF)) * mul;
    if (sortField === 'durasi') {
      const da = durasiMenit(a.mulaiAt, a.selesaiAt) ?? INF;
      const db = durasiMenit(b.mulaiAt, b.selesaiAt) ?? INF;
      return (da - db) * mul;
    }
    // nilaiAkhir: null goes last
    const va = a.nilaiAkhir ?? INF;
    const vb = b.nilaiAkhir ?? INF;
    return (va - vb) * mul;
  }) : [];

  // Daftar kelas unik dari data ujian (untuk filter dropdown)
  const kelasList = useMemo(() => {
    if (!Array.isArray(rekapData)) return [];
    const map = new Map<string, { id: string; nama: string }>();
    for (const s of rekapData) {
      if (s.siswa?.kelas?.id) map.set(s.siswa.kelas.id, { id: s.siswa.kelas.id, nama: s.siswa.kelas.nama });
    }
    return [...map.values()].sort((a, b) => a.nama.localeCompare(b.nama));
  }, [rekapData]);

  // Data yang ditampilkan di tabel — hasil sort + filter kelas
  const displayData = useMemo(
    () => filterKelas ? sortedData.filter((s: any) => s.siswa?.kelas?.id === filterKelas) : sortedData,
    [sortedData, filterKelas]
  );

  const getToken = () => {
    let token = localStorage.getItem('token');
    if (!token) {
      try {
        const raw = localStorage.getItem('auth-storage');
        if (raw) token = JSON.parse(raw)?.state?.token;
      } catch { /* ignore */ }
    }
    return token;
  };

  const handleExport = async (format: 'xlsx' | 'pdf') => {
    if (!selectedUjian) return;
    try {
      setIsExporting(format);
      const token = getToken();
      const resp = await fetch(`/api/guru/ujian/${selectedUjian}/export?format=${format}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!resp.ok) throw new Error('Gagal mengunduh file');
      const blob = await resp.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = href;
      a.download = `nilai-ujian.${format === 'xlsx' ? 'xlsx' : 'pdf'}`;
      a.click();
      URL.revokeObjectURL(href);
      toast.success(`File ${format.toUpperCase()} berhasil diunduh`);
    } catch (err: any) {
      toast.error(err.message || 'Gagal mengunduh file');
    } finally {
      setIsExporting(null);
    }
  };

  const handleOpenDetail = async (sesiId: string) => {
    if (!sesiId) {
      toast.error('Siswa belum mulai mengerjakan ujian');
      return;
    }
    setDetailSesiId(sesiId);
    setDetailData(null);
    setIsLoadingDetail(true);
    try {
      const res = await api.get(`/api/guru/ujian/${selectedUjian}/sesi/${sesiId}`);
      setDetailData(res);
    } catch (err: any) {
      toast.error('Gagal memuat detail jawaban');
      setDetailSesiId(null);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const URAIAN = ['URAIAN_SINGKAT', 'ESAI'];
  const kejadianDetail = Array.isArray(rekapData)
    ? rekapData.find((s: any) => s.sesiId === detailSesiId)?.pelanggaran ?? [] : [];

  const statusBadge = (status: string, reason: string | null) => {
    if (reason === 'timeout') return <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">Waktu Habis</Badge>;
    if (status === 'AUTO_SUBMIT') return <Badge variant="destructive">Dihentikan</Badge>;
    if (status === 'SELESAI') return <Badge variant="outline" className="border-green-200 bg-green-50 text-green-700">Selesai</Badge>;
    if (status === 'SEDANG_BERLANGSUNG') return <Badge>Berlangsung</Badge>;
    return <Badge variant="outline" className="text-on-surface-variant">Belum Mulai</Badge>;
  };

  const SortIcon = ({ field }: { field: string }) => {
    if (sortField !== field) return <ChevronUp className="w-3.5 h-3.5 opacity-20" />;
    return sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />;
  };

  // Stats — berbasis displayData agar mencerminkan filter kelas aktif
  const stats = useMemo(() => {
    const result = { peserta: 0, rataRata: 0, tertinggi: 0, terendah: 0 };
    if (!displayData.length) return result;
    const selesai = displayData.filter((s: any) => (s.status === 'SELESAI' || s.status === 'AUTO_SUBMIT') && s.nilaiAkhir !== null);
    result.peserta = selesai.length;
    if (selesai.length > 0) {
      const sum = selesai.reduce((a: number, b: any) => a + b.nilaiAkhir, 0);
      result.rataRata = Math.round(sum / selesai.length);
      result.tertinggi = Math.max(...selesai.map((s: any) => s.nilaiAkhir));
      result.terendah = Math.min(...selesai.map((s: any) => s.nilaiAkhir));
    }
    return result;
  }, [displayData]);

  return (
    <div className="space-y-6">
      {/* Modal Detail Jawaban */}
      {detailSesiId && (
        <div className="fixed inset-0 z-50 m-0! flex items-center justify-center bg-navy-950/60 backdrop-blur-sm p-4" onClick={() => setDetailSesiId(null)}>
          <div
            ref={detailModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-jawaban-title"
            className="bg-white rounded-3xl border border-bone-200 shadow-xl w-full max-w-3xl max-h-[85vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-bone-200">
              <div>
                <h2 id="detail-jawaban-title" className="font-display text-lg font-bold text-on-surface">Detail Jawaban</h2>
                {detailData && (
                  <p className="text-sm text-on-surface-variant mt-0.5">
                    {detailData.siswa.nama} — NIS {detailData.siswa.nis}
                    {detailData.sesi.nilaiAkhir !== null && (
                      <span className="ml-2"><ChipNilai nilai={detailData.sesi.nilaiAkhir} /></span>
                    )}
                  </p>
                )}
              </div>
              <button className="p-2 rounded-lg hover:bg-surface-container text-on-surface-variant" onClick={() => setDetailSesiId(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 p-6">
              {isLoadingDetail ? (
                <div className="py-12 text-center text-on-surface-variant">Memuat jawaban...</div>
              ) : detailData ? (
                <div className="space-y-3">
                  {kejadianDetail.length > 0 && (
                    <div className="rounded-2xl border border-red-200 bg-red-50/60 p-4">
                      <h3 className="mb-3 flex items-center gap-2 font-bold text-red-700"><AlertTriangle className="w-4 h-4" /> Pelanggaran</h3>
                      <DaftarKejadian kejadian={kejadianDetail} />
                    </div>
                  )}
                  {detailData.detail.map((item: any) => (
                    <div key={item.nomor} className={`rounded-2xl border p-4 ${item.tidakDijawab || URAIAN.includes(item.tipe) ? 'border-bone-200 bg-bone-50' : item.isBenar ? 'border-green-200 bg-green-50/60' : 'border-red-200 bg-red-50/60'}`}>
                      <div className="flex items-start gap-3">
                        <span className="shrink-0 w-7 h-7 rounded-full bg-surface-container-high text-on-surface text-xs font-bold flex items-center justify-center">{item.nomor}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-on-surface leading-snug">{item.teks}</p>
                          {URAIAN.includes(item.tipe) ? (
                            <div className="mt-2 space-y-1 text-xs">
                              <p className="whitespace-pre-wrap break-words text-on-surface">{item.jawabanTeks || 'Tidak dijawab'}</p>
                              <p className="font-semibold text-on-surface-variant">
                                {item.nilaiUraian != null ? `Nilai: ${item.nilaiUraian} / 10` : item.tidakDijawab ? '' : 'Belum dikoreksi'}
                              </p>
                            </div>
                          ) : (
                          <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            <div className="flex items-center gap-1.5">
                              <span className="text-on-surface-variant shrink-0">Jawaban siswa:</span>
                              {item.tidakDijawab ? (
                                <span className="text-outline italic">Tidak dijawab</span>
                              ) : (
                                <span className={`font-medium ${item.isBenar ? 'text-green-700' : 'text-red-700'}`}>
                                  {item.opsiDipilih?.teks ?? '-'}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-on-surface-variant shrink-0">Jawaban benar:</span>
                              <span className="font-medium text-green-700">{item.opsiBenar?.teks ?? '-'}</span>
                            </div>
                          </div>
                          )}
                        </div>
                        <div className="shrink-0">
                          {URAIAN.includes(item.tipe) ? (
                            <PenLine className="w-5 h-5 text-primary" />
                          ) : item.tidakDijawab ? (
                            <MinusCircle className="w-5 h-5 text-outline" />
                          ) : item.isBenar ? (
                            <CheckCircle2 className="w-5 h-5 text-green-700" />
                          ) : (
                            <XCircle className="w-5 h-5 text-error" />
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="px-6 py-4 border-t border-bone-200 flex justify-between items-center text-sm text-on-surface-variant">
              {detailData && (
                <>
                  <span>
                    {detailData.detail.filter((d: any) => d.isBenar).length} benar /&nbsp;
                    {detailData.detail.filter((d: any) => !d.isBenar && !d.tidakDijawab && !URAIAN.includes(d.tipe)).length} salah /&nbsp;
                    {detailData.detail.filter((d: any) => d.tidakDijawab).length} tidak dijawab
                  </span>
                  <span>{detailData.detail.length} soal total</span>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-on-surface">Rekapitulasi Nilai</h1>
          <p className="text-on-surface-variant mt-1">Pantau hasil ujian dan analisis performa siswa.</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => handleExport('xlsx')}
            disabled={isExporting !== null || !selectedUjian}
            className="gap-2 bg-green-600 text-white border-green-600 hover:bg-green-700"
          >
            {isExporting === 'xlsx' ? <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : <Download className="w-4 h-4" />}
            Export Excel
          </Button>
          <Button
            variant="outline"
            onClick={() => handleExport('pdf')}
            disabled={isExporting !== null || !selectedUjian}
            className="gap-2 bg-error-container text-error border-error/20 hover:bg-error-container hover:text-error"
          >
            {isExporting === 'pdf' ? <div className="w-4 h-4 border-2 border-error/40 border-t-red-700 rounded-full animate-spin" /> : <Download className="w-4 h-4" />}
            Export PDF
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-bone-200 overflow-hidden shadow-sm">
        <div className="px-6 py-5 border-b border-bone-200">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h2 className="font-display text-xl font-bold text-on-surface">Filter Ujian</h2>
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <div className="w-full sm:w-96">
                <Select value={selectedUjian} onChange={e => setSelectedUjian(e.target.value)} disabled={ujianList.length === 0}>
                  {ujianList.length === 0 && <option value="">Belum ada ujian terlaksana</option>}
                  {ujianList.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.judul} — {u.mataPelajaran} ({new Date(u.tanggalMulai).toLocaleDateString('id-ID')})
                    </option>
                  ))}
                </Select>
              </div>
              {kelasList.length > 1 && (
                <div className="w-full sm:w-44">
                  <Select value={filterKelas} onChange={e => setFilterKelas(e.target.value)}>
                    <option value="">Semua Kelas</option>
                    {kelasList.map(k => (
                      <option key={k.id} value={k.id}>{k.nama}</option>
                    ))}
                  </Select>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="p-6">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
              <p className="text-sm text-on-surface-variant">Memuat analisis data...</p>
            </div>
          ) : !Array.isArray(rekapData) ? (
            <div className="py-16 text-center space-y-2">
              <p className="text-on-surface font-medium">Silakan pilih ujian</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Stat Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-bone-50 border border-bone-200 p-4 rounded-xl">
                  <p className="text-sm text-on-surface-variant font-medium mb-1">Total Selesai</p>
                  <p className="text-2xl font-bold text-on-surface">{stats.peserta} <span className="text-sm font-normal text-on-surface-variant">siswa</span></p>
                </div>
                <div className="bg-navy-50 border border-primary/20 p-4 rounded-xl">
                  <p className="text-sm text-primary font-medium mb-1">Rata-rata Kelas</p>
                  <p className="text-2xl font-bold text-primary">{stats.rataRata}</p>
                </div>
                <div className="bg-green-50 border border-green-200 p-4 rounded-xl">
                  <p className="text-sm text-green-700 font-medium mb-1">Nilai Tertinggi</p>
                  <p className="text-2xl font-bold text-green-700">{stats.tertinggi}</p>
                </div>
                <div className="bg-error-container border border-error/20 p-4 rounded-xl">
                  <p className="text-sm text-error font-medium mb-1">Nilai Terendah</p>
                  <p className="text-2xl font-bold text-error">{stats.terendah}</p>
                </div>
              </div>

              {/* Tabel */}
              <div className="overflow-x-auto border border-bone-200 rounded-2xl">
                <table className="w-full text-sm text-left">
                  <thead className="bg-bone-50 text-on-surface-variant border-b border-bone-200">
                    <tr>
                      <th className="px-4 py-3 font-semibold w-12 text-center">No</th>
                      {[
                        { field: 'nama', label: 'Identitas Siswa' },
                        { field: 'kelas', label: 'Kelas' },
                        { field: 'nilaiAkhir', label: 'Nilai Akhir' },
                        { field: 'status', label: 'Status' },
                        { field: 'mulaiAt', label: 'Mulai' },
                        { field: 'selesaiAt', label: 'Selesai' },
                        { field: 'durasi', label: 'Durasi' },
                      ].map(col => (
                        <th
                          key={col.field}
                          className={`px-4 py-3 font-semibold cursor-pointer select-none hover:bg-surface-container transition-colors whitespace-nowrap ${['nilaiAkhir', 'status', 'mulaiAt', 'selesaiAt', 'durasi'].includes(col.field) ? 'text-center' : ''}`}
                          onClick={() => handleSort(col.field)}
                        >
                          <span className="inline-flex items-center gap-1">
                            {col.label}
                            <SortIcon field={col.field} />
                          </span>
                        </th>
                      ))}
                      <th className="px-4 py-3 font-semibold text-center">Pelanggaran</th>
                      <th className="px-4 py-3 font-semibold text-center w-24">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-bone-200">
                    {displayData.map((sesi: any, index: number) => (
                      <tr key={sesi.sesiId ?? sesi.siswa.id} className="hover:bg-navy-50 transition-colors">
                        <td className="px-4 py-3 text-center text-on-surface-variant">{index + 1}</td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-on-surface">{sesi.siswa.nama}</p>
                          <p className="text-xs text-on-surface-variant mt-0.5">NIS: {sesi.siswa.nis}</p>
                        </td>
                        <td className="px-4 py-3 text-on-surface-variant">{sesi.siswa.kelas?.nama || '-'}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-center gap-1.5">
                            <ChipNilai nilai={sesi.nilaiAkhir} kosong="—" />
                          </div>
                        </td>
                        <td className="px-4 py-4 text-center">
                          {statusBadge(sesi.status, sesi.submitReason)}
                        </td>
                        <td className="px-4 py-3 text-center text-sm text-on-surface-variant tabular-nums">
                          {fmtWaktu(sesi.mulaiAt)}
                        </td>
                        <td className="px-4 py-3 text-center text-sm text-on-surface-variant tabular-nums">
                          {fmtWaktu(sesi.selesaiAt)}
                        </td>
                        <td className="px-4 py-3 text-center text-sm tabular-nums">
                          {(() => {
                            const d = durasiMenit(sesi.mulaiAt, sesi.selesaiAt);
                            return d !== null
                              ? <span className="font-medium text-on-surface">{d} <span className="text-xs text-on-surface-variant font-normal">mnt</span></span>
                              : <span className="text-outline">—</span>;
                          })()}
                        </td>
                        <td className="px-4 py-4 text-center">
                          {sesi.pelanggaran?.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => handleOpenDetail(sesi.sesiId)}
                              title="Lihat rincian pelanggaran"
                              className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700 ring-1 ring-red-200 hover:bg-red-100"
                            >
                              <AlertTriangle className="w-3 h-3" /> {sesi.pelanggaran.filter((p: any) => !hanyaDicatat(p.tipe)).length}x
                            </button>
                          ) : (
                            <span className="text-outline">—</span>
                          )}
                        </td>
                        <td className="px-4 py-4 text-center">
                          <div className="flex gap-1 justify-center">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-primary bg-navy-50 hover:bg-navy-50 h-8"
                              onClick={() => handleOpenDetail(sesi.sesiId)}
                              disabled={!sesi.sesiId}
                            >
                              <Search className="w-4 h-4 mr-1" /> Detail
                            </Button>
                            {sesi.status === 'SEDANG_BERLANGSUNG' && (
                              <IzinkanPerangkat ringkas ujianId={selectedUjian} sesiId={sesi.sesiId} nama={sesi.siswa.nama} />
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-amber-900 hover:bg-amber-50 h-8 px-2"
                              onClick={() => setResetTarget({
                                sesiId: sesi.sesiId,
                                nama: sesi.siswa.nama,
                                nis: sesi.siswa.nis,
                              })}
                              disabled={!sesi.sesiId}
                              title="Reset — siswa bisa kerjakan ulang"
                              aria-label={`Reset sesi ujian ${sesi.siswa.nama}`}
                            >
                              <RotateCcw className="w-4 h-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {rekapData.length === 0 && (
                      <tr>
                        <td colSpan={10} className="px-4 py-10 text-center text-on-surface-variant">
                          Belum ada peserta yang mengikuti ujian ini.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Modal Konfirmasi Reset Sesi ──────────────────── */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 m-0! flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-sm">
          <div
            ref={resetModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-sesi-title"
            className="w-full max-w-md bg-white rounded-3xl border border-bone-200 shadow-xl animate-in fade-in zoom-in-95 duration-200"
          >
            <div className="px-6 pt-6 pb-4">
              <div className="mx-auto w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center mb-3">
                <RotateCcw className="w-6 h-6 text-amber-900" />
              </div>
              <h2 id="reset-sesi-title" className="font-display text-lg font-bold text-on-surface text-center">
                Reset Sesi Ujian?
              </h2>
              <p className="text-sm text-on-surface-variant text-center mt-1">
                <strong className="text-on-surface">{resetTarget.nama}</strong>
                <span className="text-outline"> (NIS {resetTarget.nis})</span>
              </p>
              <div className="mt-4 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3">
                Jawaban, nilai, dan catatan pelanggaran siswa ini akan <strong>dihapus permanen</strong>. Siswa bisa mengerjakan ujian dari awal lagi.
              </div>
            </div>
            <div className="px-6 pb-6 flex gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setResetTarget(null)}
                disabled={isResetting}
                className="flex-1"
              >
                Batal
              </Button>
              <Button
                type="button"
                onClick={handleResetSesi}
                disabled={isResetting}
                className="flex-1 bg-amber-700 text-white hover:bg-amber-800"
              >
                {isResetting ? 'Memproses...' : 'Ya, Reset'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
