import { toast } from 'sonner';
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Select } from "../../components/ui/select";
import { Clock, BookOpen, AlertCircle, FileText, CheckCircle2, History, ChevronUp, ChevronDown } from "lucide-react";
import api from "../../lib/api";
import { formatDate } from "../../lib/utils";
import { useModalA11y } from "../../hooks/useModalA11y";
import { ErrorState } from "../../components/ui/ErrorState";
import { ChipNilai } from "../../components/Nilai";
import { keluarLayarPenuh, masukLayarPenuh, siapkanAlarm } from "../../lib/layarUjian";

export default function ExamList() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'AKTIF' | 'RIWAYAT'>('AKTIF');
  const [ujianAktif, setUjianAktif] = useState<any[]>([]);
  const [riwayat, setRiwayat] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [startingUjianId, setStartingUjianId] = useState<string | null>(null);

  // Modal konfirmasi mulai
  const [confirmModal, setConfirmModal] = useState<any | null>(null);
  const confirmModalRef = useModalA11y<HTMLDivElement>(confirmModal !== null, () => setConfirmModal(null));

  // Riwayat filter + sort
  const [filterMapel, setFilterMapel] = useState<string>('');
  const [sortField, setSortField] = useState<'selesaiAt' | 'nilaiAkhir'>('selesaiAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  // Auto-refetch saat user balik ke tab — skenario: admin reset sesi
  // siswa di tab lain, atau siswa pindah app sebentar. Refresh otomatis
  // supaya status ujian (sudah selesai / belum) sinkron dgn server.
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible') fetchData();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setErrorMsg(null);
      if (activeTab === 'AKTIF') {
        const res = await api.get('/api/siswa/ujian-aktif');
        setUjianAktif(res);
      } else {
        // Endpoint paginated — tab riwayat di ExamList lebih cocok "ringkasan",
        // halaman dedicated /riwayat punya pagination penuh.
        const res = await api.get('/api/siswa/hasil?limit=100');
        setRiwayat(res?.data ?? []);
      }
    } catch (error: any) {
      setErrorMsg(error?.message || 'Gagal memuat data ujian.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleMulaiUjian = async (ujianId: string) => {
    try {
      setStartingUjianId(ujianId);
      // Browser hanya mengizinkan layar penuh dan suara langsung dari klik ini.
      siapkanAlarm();
      const layarPenuh = masukLayarPenuh();
      const res = await api.post(`/api/siswa/ujian/${ujianId}/mulai`);
      await layarPenuh;
      setConfirmModal(null);
      navigate(`/exam/${res.sessionId}`);
    } catch (err: any) {
      await keluarLayarPenuh();
      toast.error(err.message || 'Gagal memulai ujian');
    } finally {
      setStartingUjianId(null);
    }
  };

  const mapelList = Array.from(new Set(riwayat.map(s => s.ujian?.mataPelajaran).filter(Boolean))).sort();

  const handleSortRiwayat = (field: 'selesaiAt' | 'nilaiAkhir') => {
    if (sortField === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const filteredRiwayat = riwayat
    .filter(s => !filterMapel || s.ujian?.mataPelajaran === filterMapel)
    .sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortField === 'nilaiAkhir') {
        return ((a.nilaiAkhir ?? -1) - (b.nilaiAkhir ?? -1)) * mul;
      }
      return (new Date(a.selesaiAt || a.mulaiAt).getTime() - new Date(b.selesaiAt || b.mulaiAt).getTime()) * mul;
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-on-surface">Ujian Online</h1>
          <p className="text-on-surface-variant mt-1">Selesaikan ujian Anda tepat waktu.</p>
        </div>
      </div>

      <div className="inline-flex max-w-full gap-1 rounded-full border border-bone-200 bg-white p-1">
        {([['AKTIF', 'Ujian Aktif', AlertCircle], ['RIWAYAT', 'Riwayat Nilai', History]] as const).map(([id, label, Ikon]) => (
          <button
            key={id}
            type="button"
            aria-pressed={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${activeTab === id ? 'bg-primary text-white' : 'text-on-surface-variant hover:bg-bone-100 hover:text-on-surface'}`}
          >
            <Ikon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="py-16 flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
          <p className="text-sm text-on-surface-variant">Memuat data...</p>
        </div>
      ) : errorMsg ? (
        <ErrorState message={errorMsg} onRetry={fetchData} />
      ) : activeTab === 'AKTIF' ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {ujianAktif.length === 0 ? (
            <div className="col-span-full py-16 flex flex-col items-center justify-center text-on-surface-variant border-2 border-dashed border-bone-200 bg-white rounded-3xl px-6 text-center">
               <CheckCircle2 className="w-12 h-12 text-outline-variant mb-3" />
               <p className="text-lg font-medium text-on-surface">Tidak ada ujian aktif</p>
               <p className="text-sm">Selamat bersantai! Belum ada ujian yang harus dikerjakan.</p>
               <Button variant="outline" className="mt-4" onClick={() => setActiveTab('RIWAYAT')}>Lihat Riwayat Nilai</Button>
            </div>
          ) : (
            ujianAktif.map(ujian => (
              <div key={ujian.id} className="bg-white border border-bone-200 rounded-3xl hover:border-navy-200 hover:shadow-md transition-all flex flex-col shadow-sm">
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
                    <Badge variant="outline" className="border-bone-300 bg-bone-50 text-[10px] uppercase font-semibold">{ujian.tipeUjian.replace(/_/g, ' ')}</Badge>
                    <span className="text-xs font-semibold text-red-700 bg-red-50 ring-1 ring-red-200 px-2.5 py-1 rounded-full">
                      Tutup: {formatDate(ujian.tanggalSelesai, 'datetime')}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-lg text-on-surface mb-2 leading-snug">
                    {ujian.judul}
                  </h3>
                  <div className="space-y-2 mt-auto pt-4 text-sm text-on-surface-variant">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-primary" />
                      {ujian.mataPelajaran}
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-primary" />
                      Durasi: {ujian.durasi} menit
                    </div>
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-primary" />
                      {ujian._count?.soal || 0} Soal
                    </div>
                  </div>
                  <div className="mt-6 pt-4 border-t border-bone-200">
                    <Button className="w-full" onClick={() => setConfirmModal(ujian)}>
                      Mulai Ujian
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-bone-200 overflow-hidden shadow-sm">
          {riwayat.length > 0 && (
            <div className="px-5 py-4 border-b border-bone-200 flex flex-wrap items-center gap-3">
              <span className="text-sm text-on-surface-variant shrink-0">Filter:</span>
              <Select
                value={filterMapel}
                onChange={e => setFilterMapel(e.target.value)}
                className="h-8 text-sm w-52"
              >
                <option value="">Semua Mata Pelajaran</option>
                {mapelList.map(m => <option key={m} value={m}>{m}</option>)}
              </Select>
              {filterMapel && (
                <button onClick={() => setFilterMapel('')} className="text-xs text-primary hover:underline">Reset</button>
              )}
            </div>
          )}
          <div>
            {riwayat.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center text-on-surface-variant rounded-xl">
                <History className="w-12 h-12 text-outline-variant mb-3" />
                <p className="text-lg font-medium text-on-surface">Belum ada riwayat</p>
                <p className="text-sm">Anda belum mengerjakan ujian apapun.</p>
                <Button variant="outline" className="mt-4" onClick={() => setActiveTab('AKTIF')}>Lihat Ujian Aktif</Button>
              </div>
            ) : filteredRiwayat.length === 0 ? (
              <div className="py-10 text-center text-on-surface-variant text-sm">
                Tidak ada ujian untuk mata pelajaran ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-bone-200 bg-bone-50">
                      <th
                        className="px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider cursor-pointer select-none hover:bg-surface-container-low"
                        onClick={() => handleSortRiwayat('selesaiAt')}
                      >
                        <span className="inline-flex items-center gap-1">
                          Tanggal
                          {sortField === 'selesaiAt'
                            ? sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />
                            : <ChevronUp className="w-3.5 h-3.5 opacity-20" />}
                        </span>
                      </th>
                      <th className="px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Ujian</th>
                      <th className="hidden md:table-cell px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Mata Pelajaran</th>
                      <th className="hidden md:table-cell px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider text-center">Status</th>
                      <th
                        className="px-5 py-4 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider text-center cursor-pointer select-none hover:bg-surface-container-low"
                        onClick={() => handleSortRiwayat('nilaiAkhir')}
                      >
                        <span className="inline-flex items-center justify-center gap-1">
                          Nilai
                          {sortField === 'nilaiAkhir'
                            ? sortDir === 'asc' ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />
                            : <ChevronUp className="w-3.5 h-3.5 opacity-20" />}
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-bone-200">
                    {filteredRiwayat.map(sesi => (
                      <tr
                        key={sesi.id}
                        className="hover:bg-navy-50 transition-colors cursor-pointer"
                        onClick={() => navigate(`/dashboard/siswa/hasil/${sesi.id}`)}
                        title="Klik untuk lihat detail"
                      >
                        <td className="px-5 py-4 text-on-surface-variant sm:whitespace-nowrap">
                          {formatDate(sesi.selesaiAt || sesi.mulaiAt)}
                        </td>
                        <td className="px-5 py-4 font-semibold text-on-surface">
                          {sesi.ujian?.judul}
                          <span className="block md:hidden mt-0.5 text-xs font-normal text-on-surface-variant">
                            {sesi.ujian?.mataPelajaran}{sesi.status === 'AUTO_SUBMIT' && ' · Auto-Submit'}
                          </span>
                        </td>
                        <td className="hidden md:table-cell px-5 py-4 text-on-surface-variant">
                          {sesi.ujian?.mataPelajaran}
                        </td>
                        <td className="hidden md:table-cell px-5 py-4 text-center">
                          <Badge
                            variant="outline"
                            className={
                              sesi.status === 'SELESAI' ? 'border-green-200 text-green-700 bg-green-50' :
                              sesi.status === 'AUTO_SUBMIT' ? 'border-red-200 text-red-700 bg-red-50' : ''
                            }
                          >
                            {sesi.status === 'SELESAI' ? 'Selesai' :
                             sesi.status === 'AUTO_SUBMIT' ? 'Auto-Submit' : sesi.status}
                          </Badge>
                        </td>
                        <td className="px-5 py-4 text-center">
                          <ChipNilai nilai={sesi.nilaiAkhir} kosong="—" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Mulai Ujian */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-inverse-surface/50 backdrop-blur-sm">
          <div
            ref={confirmModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mulai-ujian-title"
            className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto bg-white rounded-3xl shadow-2xl animate-in fade-in zoom-in-95 duration-200"
          >
            <div className="px-6 py-5 bg-navy-800 text-white">
              <h2 id="mulai-ujian-title" className="font-display text-xl font-bold">Mulai Ujian?</h2>
              <p className="text-sm text-white/75 mt-0.5">Perhatikan peraturan sebelum memulai ujian.</p>
            </div>
            <div className="px-6 pt-6 pb-4 space-y-4">
              <div className="font-semibold text-on-surface text-lg">{confirmModal.judul}</div>
              <ul className="text-sm text-on-surface-variant space-y-2 list-disc pl-5">
                <li>Durasi ujian adalah <b>{confirmModal.durasi} menit</b>. Waktu tidak akan berhenti meskipun Anda keluar dari browser.</li>
                <li>Ujian berjalan <b>layar penuh</b>. Keluar dari layar penuh, pindah tab, atau membuka aplikasi lain membunyikan alarm dan <b>tercatat di guru dan admin</b>.</li>
                <li>Pada pelanggaran ke-3, ujian <b>otomatis diakhiri</b>.</li>
                <li>Pastikan koneksi internet Anda stabil sebelum memulai.</li>
              </ul>
              <div className="bg-amber-50 text-amber-900 p-3 rounded-xl text-sm border border-amber-200 mt-4 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Ujian yang sudah dimulai tidak bisa dibatalkan atau diulangi.</span>
              </div>
            </div>
            <div className="px-6 py-4 bg-bone-50 border-t border-bone-200 flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setConfirmModal(null)} disabled={startingUjianId !== null}>Batal</Button>
              <Button onClick={() => handleMulaiUjian(confirmModal.id)} disabled={startingUjianId === confirmModal.id} className="gap-2">
                {startingUjianId === confirmModal.id ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    Menyiapkan...
                  </>
                ) : (
                  'Mulai Sekarang'
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
