import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { CheckCircle2, XCircle, Clock, AlertTriangle, ArrowLeft, ShieldAlert, Lock, ChevronDown, ChevronUp, MinusCircle, PenLine } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import api from '../../../lib/api';
import { ErrorState } from '../../../components/ui/ErrorState';
import { gayaNilai } from '../../../components/Nilai';
import { formatDateTime } from '../../../lib/format';
import { hanyaDicatat, labelPelanggaran } from '../../../lib/pelanggaranUjian';

interface Pelanggaran {
  tipe: string;
  pesan: string;
  timestamp: string;
}

interface JawabanItem {
  nomor: number;
  teks: string;
  tipe: string;
  opsiDipilih: { teks: string } | null;
  opsiBenar: { teks: string } | null;
  // Untuk PG_KOMPLEKS — list opsi (single-select tetap pakai opsiDipilih/opsiBenar di atas)
  opsiDipilihList?: { teks: string }[];
  opsiBenarList?: { teks: string }[];
  isBenar: boolean;
  // Uraian dan esai: dinilai guru, skala 0–10
  jawabanTeks?: string | null;
  nilaiUraian?: number | null;
  catatanGuru?: string | null;
  tidakDijawab: boolean;
}

interface HasilData {
  id: string;
  status: string;
  nilaiAkhir: number;
  submitReason: string;
  mulaiAt: string;
  selesaiAt: string;
  jumlahBenar: number;
  totalSoal: number;
  siswa: { nama: string };
  ujian: { judul: string; mataPelajaran: string; durasi: number };
  pelanggaran: Pelanggaran[];
  totalPilihan: number;
  /** Selama false, server tidak mengirim jawaban sama sekali */
  kunciTerbuka: boolean;
  kunciDibukaAt: string | null;
  jawaban: JawabanItem[];
  /** null kalau ujian tidak punya soal uraian */
  semuaUraianDinilai?: boolean | null;
}

const isUraian = (tipe: string) => tipe === 'URAIAN_SINGKAT' || tipe === 'ESAI';

function formatDurasi(mulaiAt: string, selesaiAt: string, maksMenit?: number): string {
  let diff = Math.floor((new Date(selesaiAt).getTime() - new Date(mulaiAt).getTime()) / 1000);
  // Cap ke durasi maks ujian — kalau wall-clock melebihi (mis. siswa idle/abandon),
  // pakai durasi resmi ujian. Lebih masuk akal daripada angka jam-jaman.
  if (typeof maksMenit === 'number' && diff > maksMenit * 60) {
    diff = maksMenit * 60;
  }
  const menit = Math.floor(diff / 60);
  const detik = diff % 60;
  if (menit === 0) return `${detik} detik`;
  return `${menit} menit ${detik > 0 ? `${detik} detik` : ''}`.trim();
}

function formatWaktu(iso: string): string {
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function labelSubmit(reason: string, status: string): { teks: string; variant: 'default' | 'destructive' | 'outline' } {
  if (reason === 'timeout') return { teks: 'Waktu Habis', variant: 'outline' };
  if (status === 'AUTO_SUBMIT') return { teks: 'Dihentikan (Pelanggaran)', variant: 'destructive' };
  return { teks: 'Selesai Manual', variant: 'default' };
}

export default function HasilUjian() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<HasilData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);

  const muat = () => {
    if (!sessionId) return;
    setError(null);
    api.get(`/api/siswa/sesi/${sessionId}/hasil`)
      .then(setData)
      .catch((err: any) => setError(err?.message ?? 'Gagal memuat hasil ujian.'));
  };

  useEffect(muat, [sessionId]);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <ErrorState message={error} onRetry={muat} className="py-6" />
        <Button variant="outline" onClick={() => navigate('/dashboard/siswa')}>
          Kembali ke Dashboard
        </Button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
        <p className="text-sm text-on-surface-variant">Memuat hasil ujian...</p>
      </div>
    );
  }

  const nilai = data.nilaiAkhir ?? 0;
  const nilaiDisplay = Math.round(nilai * 100) / 100;

  const gaya = gayaNilai(nilai);

  const scoreLabel =
    nilai >= 75 ? 'Lulus' :
    nilai >= 60 ? 'Cukup' :
    'Belum Lulus';

  const submitInfo = labelSubmit(data.submitReason, data.status);
  const uraian = data.jawaban?.filter(j => isUraian(j.tipe)) ?? [];
  const pilihan = data.jawaban?.filter(j => !isUraian(j.tipe)) ?? [];
  const salahCount = pilihan.filter(j => !j.isBenar && !j.tidakDijawab).length;
  const tidakDijawabCount = pilihan.filter(j => j.tidakDijawab).length;

  return (
    <div className="max-w-3xl mx-auto space-y-5">

      {/* Header */}
      <div>
        <button
          onClick={() => navigate('/dashboard/siswa')}
          className="flex items-center gap-1.5 text-sm text-on-surface-variant hover:text-on-surface transition-colors mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Dashboard
        </button>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-on-surface">{data.ujian.judul}</h1>
        <p className="text-on-surface-variant mt-0.5">{data.ujian.mataPelajaran}</p>
      </div>

      {/* Skor utama — selalu tampilkan (per kebijakan user) */}
      <div className={`rounded-3xl p-8 text-center ring-1 sm:p-10 ${gaya.panel}`}>
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-on-surface-variant">Nilai Anda</p>
        <p className={`font-display text-6xl font-extrabold tabular-nums sm:text-7xl ${gaya.teks}`}>{nilaiDisplay}</p>
        <span className={`mt-4 inline-block rounded-full bg-white px-4 py-1.5 text-sm font-bold ${gaya.teks}`}>
          {scoreLabel}
        </span>
        {data.semuaUraianDinilai === false && (
          <p className="mt-4 text-sm text-on-surface-variant">Nilai sementara. Jawaban uraian belum selesai dinilai guru.</p>
        )}
      </div>

      {/* Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-3xl border border-bone-200 shadow-sm p-5 flex items-center gap-3">
          <CheckCircle2 className="w-8 h-8 text-green-700 shrink-0" />
          <div>
            <p className="text-xs text-on-surface-variant">Pilihan Ganda Benar</p>
            <p className="text-xl font-bold text-on-surface">
              {data.jumlahBenar}
              <span className="text-sm font-normal text-on-surface-variant"> / {data.totalPilihan}</span>
            </p>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-bone-200 shadow-sm p-5 flex items-center gap-3">
          <Clock className="w-8 h-8 text-primary shrink-0" />
          <div>
            <p className="text-xs text-on-surface-variant">Durasi Pengerjaan</p>
            <p className="text-lg font-bold text-on-surface">
              {data.mulaiAt && data.selesaiAt
                ? formatDurasi(data.mulaiAt, data.selesaiAt, data.ujian.durasi)
                : `${data.ujian.durasi} menit`}
            </p>
            <p className="text-xs text-on-surface-variant mt-0.5">Maks: {data.ujian.durasi} menit</p>
          </div>
        </div>
      </div>

      {/* Status Submit */}
      <div className="bg-white rounded-3xl border border-bone-200 shadow-sm p-5 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs text-on-surface-variant mb-1">Status Ujian</p>
          <Badge variant={submitInfo.variant}>{submitInfo.teks}</Badge>
        </div>
        {data.mulaiAt && (
          <div className="text-right">
            <p className="text-xs text-on-surface-variant mb-1">Waktu Mulai</p>
            <p className="text-sm font-medium text-on-surface">{formatWaktu(data.mulaiAt)}</p>
          </div>
        )}
        {data.selesaiAt && (
          <div className="text-right">
            <p className="text-xs text-on-surface-variant mb-1">Waktu Selesai</p>
            <p className="text-sm font-medium text-on-surface">{formatWaktu(data.selesaiAt)}</p>
          </div>
        )}
      </div>

      {/* Pelanggaran */}
      {data.pelanggaran.length > 0 && (
        <div className="bg-amber-50 rounded-3xl border border-amber-200 p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-900">
            <ShieldAlert className="w-5 h-5" />
            <p className="font-semibold text-sm">
              Catatan Pelanggaran ({data.pelanggaran.filter(p => !hanyaDicatat(p.tipe)).length})
            </p>
          </div>
          <ul className="space-y-2">
            {data.pelanggaran.map((p, i) => (
              <li key={i} className="flex items-start justify-between gap-2 text-sm">
                <span className="flex items-center gap-1.5 text-on-surface">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                  {labelPelanggaran(p.tipe)}{hanyaDicatat(p.tipe) && ' (dicatat saja)'}
                </span>
                <span className="text-on-surface-variant shrink-0">{formatWaktu(p.timestamp)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Kunci jawaban ditahan sampai ujian ditutup */}
      {!data.kunciTerbuka && (
        <div className="flex items-start gap-3 rounded-3xl border border-bone-200 bg-white p-5 shadow-sm">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div>
            <p className="font-display font-bold text-on-surface">Review jawaban belum dibuka</p>
            <p className="mt-0.5 text-sm text-on-surface-variant">
              Kunci jawaban tampil setelah ujian ditutup untuk semua siswa{data.kunciDibukaAt && `, ${formatDateTime(data.kunciDibukaAt)}`}.
            </p>
          </div>
        </div>
      )}

      {/* Review jawaban, hanya setelah ujian ditutup */}
      {data.jawaban && data.jawaban.length > 0 && (
        <div className="bg-white rounded-3xl border border-bone-200 overflow-hidden shadow-sm">
          <button
            type="button"
            aria-expanded={reviewOpen}
            className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-bone-50 transition-colors"
            onClick={() => setReviewOpen(o => !o)}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display font-bold text-on-surface">Review Jawaban</span>
              <span className="text-xs text-on-surface-variant bg-bone-100 px-2.5 py-1 rounded-full">
                {data.jumlahBenar} benar · {salahCount} salah · {tidakDijawabCount} kosong{uraian.length > 0 && ` · ${uraian.length} uraian`}
              </span>
            </div>
            {reviewOpen
              ? <ChevronUp className="w-5 h-5 text-outline-variant" />
              : <ChevronDown className="w-5 h-5 text-outline-variant" />
            }
          </button>

          {reviewOpen && (
            <div className="border-t border-bone-200 divide-y divide-bone-200">
              {data.jawaban.map((item) => (
                <div
                  key={item.nomor}
                  className={`px-5 py-4 flex gap-4 items-start ${
                    item.tidakDijawab || isUraian(item.tipe) ? 'bg-bone-50' :
                    item.isBenar ? 'bg-green-50/60' : 'bg-red-50/60'
                  }`}
                >
                  {/* Nomor + ikon */}
                  <div className="flex flex-col items-center gap-1.5 shrink-0 pt-0.5">
                    <span className="w-7 h-7 rounded-full bg-surface-container-high text-on-surface text-xs font-bold flex items-center justify-center">
                      {item.nomor}
                    </span>
                    {item.tidakDijawab
                      ? <MinusCircle className="w-4 h-4 text-outline-variant" />
                      : isUraian(item.tipe)
                        ? <PenLine className="w-4 h-4 text-primary" />
                      : item.isBenar
                        ? <CheckCircle2 className="w-4 h-4 text-green-700" />
                        : <XCircle className="w-4 h-4 text-red-700" />
                    }
                  </div>

                  {/* Konten */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-on-surface leading-snug mb-2">{item.teks}</p>
                    {isUraian(item.tipe) ? (
                      <div className="space-y-2 text-xs">
                        <p className={`whitespace-pre-wrap break-words rounded-xl border border-bone-200 bg-white p-3 text-sm ${item.jawabanTeks ? 'text-on-surface' : 'italic text-on-surface-variant'}`}>
                          {item.jawabanTeks || 'Tidak dijawab'}
                        </p>
                        {item.nilaiUraian != null
                          ? <p className="font-semibold text-on-surface">Nilai guru: {item.nilaiUraian} / 10</p>
                          : !item.tidakDijawab && <p className="font-semibold text-amber-800">Menunggu dinilai guru</p>}
                        {item.catatanGuru && <p className="text-on-surface-variant">Catatan guru: {item.catatanGuru}</p>}
                      </div>
                    ) : (
                    <div className="space-y-1 text-xs">
                      {(() => {
                        const isMulti = item.tipe === 'PG_KOMPLEKS';
                        const dipilihTeks = isMulti
                          ? (item.opsiDipilihList || []).map(o => o.teks)
                          : (item.opsiDipilih ? [item.opsiDipilih.teks] : []);
                        const benarTeks = isMulti
                          ? (item.opsiBenarList || []).map(o => o.teks)
                          : (item.opsiBenar ? [item.opsiBenar.teks] : []);
                        return (
                          <>
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-on-surface-variant shrink-0 w-28">Jawaban kamu:</span>
                              {item.tidakDijawab ? (
                                <span className="italic text-on-surface-variant">Tidak dijawab</span>
                              ) : (
                                <span className={`font-medium ${item.isBenar ? 'text-green-700' : 'text-red-700'}`}>
                                  {dipilihTeks.length > 0 ? dipilihTeks.join(', ') : '—'}
                                </span>
                              )}
                            </div>
                            {!item.isBenar && (
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-on-surface-variant shrink-0 w-28">Jawaban benar:</span>
                                <span className="font-medium text-green-700">
                                  {benarTeks.length > 0 ? benarTeks.join(', ') : '—'}
                                </span>
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CTA */}
      <Button className="w-full" onClick={() => navigate('/dashboard/siswa')}>
        Kembali ke Dashboard
      </Button>
    </div>
  );
}
