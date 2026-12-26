import { useQuery } from '@tanstack/react-query';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { hanyaDicatat, labelPelanggaran } from '../lib/pelanggaranUjian';
import { IzinkanPerangkat } from './IzinkanPerangkat';
import { ErrorState } from './ui/ErrorState';

interface Kejadian { id: string; tipe: string; pesan: string; timestamp: string }
interface Baris {
  sesiId: string; status: string; submitReason: string | null;
  siswa: string; kelas: string; ujianId: string; ujian: string; guru: string;
  jumlah: number; batas: number; pelanggaran: Kejadian[];
}

const jam = (iso: string) =>
  new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** Daftar kejadian satu siswa. Dipakai juga di detail rekap nilai. */
export function DaftarKejadian({ kejadian }: { kejadian: Kejadian[] }) {
  return (
    <ul className="space-y-2">
      {kejadian.map(k => (
        <li key={k.id} className="flex items-start justify-between gap-3 text-sm">
          <span className="min-w-0">
            <span className={`font-semibold ${hanyaDicatat(k.tipe) ? 'text-on-surface-variant' : 'text-red-700'}`}>
              {labelPelanggaran(k.tipe)}
            </span>
            {hanyaDicatat(k.tipe) && <span className="text-xs text-on-surface-variant"> (dicatat saja)</span>}
            <span className="block break-words text-xs text-on-surface-variant">{k.pesan}</span>
          </span>
          <time className="shrink-0 text-xs tabular-nums text-on-surface-variant">{jam(k.timestamp)}</time>
        </li>
      ))}
    </ul>
  );
}

/** Pelanggaran ujian 24 jam terakhir. Server memilih: guru melihat ujiannya, admin melihat semua. */
export function PantauPelanggaran({ tampilkanGuru = false }: { tampilkanGuru?: boolean }) {
  const { data, isLoading, error, refetch } = useQuery<Baris[]>({
    queryKey: ['ujian', 'pelanggaran'],
    queryFn: () => api.get('/api/guru/pelanggaran-ujian'),
    refetchInterval: 15_000,
  });

  return (
    <section className="overflow-hidden rounded-3xl border border-bone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-bone-200 px-5 py-5 sm:px-6">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl font-bold text-on-surface">
            <ShieldAlert className="h-5 w-5 text-red-700" /> Pelanggaran Ujian
          </h2>
          <p className="mt-0.5 text-sm text-on-surface-variant">24 jam terakhir, diperbarui tiap 15 detik.</p>
        </div>
        {!!data?.length && (
          <span className="rounded-full bg-red-50 px-3 py-1 text-sm font-bold text-red-700 ring-1 ring-red-200">{data.length} siswa</span>
        )}
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center gap-3 py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary/30 border-t-primary" />
          <p className="text-sm text-on-surface-variant">Memuat pelanggaran...</p>
        </div>
      ) : error && !data ? (
        <ErrorState message={(error as Error).message || 'Gagal memuat pelanggaran ujian.'} onRetry={() => refetch()} />
      ) : !data?.length ? (
        <div className="px-6 py-12 text-center">
          <ShieldCheck className="mx-auto mb-2 h-10 w-10 text-outline-variant" />
          <p className="font-medium text-on-surface">Belum ada pelanggaran</p>
          <p className="mt-1 text-sm text-on-surface-variant">Siswa yang keluar dari ujian akan muncul di sini.</p>
        </div>
      ) : (
        <div className="max-h-[28rem] divide-y divide-bone-200 overflow-y-auto">
          {error && <p className="bg-amber-50 px-5 py-2 text-sm text-amber-900 sm:px-6">Gagal memperbarui. Data di bawah mungkin tidak terbaru.</p>}
          {data.map(b => (
            <details key={b.sesiId} className="group">
              <summary className="flex cursor-pointer items-center justify-between gap-3 px-5 py-4 hover:bg-bone-50 sm:px-6">
                <span className="min-w-0">
                  <span className="block font-semibold text-on-surface">
                    {b.siswa} <span className="font-normal text-on-surface-variant">· {b.kelas}</span>
                  </span>
                  <span className="block truncate text-xs text-on-surface-variant">
                    {b.ujian}{tampilkanGuru && ` · ${b.guru}`}
                  </span>
                  <span className="mt-0.5 block text-xs text-on-surface-variant">
                    {labelPelanggaran(b.pelanggaran[0].tipe)}, {jam(b.pelanggaran[0].timestamp)}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className={`rounded-full px-3 py-1 text-sm font-bold tabular-nums ring-1 ${
                    b.jumlah >= b.batas ? 'bg-red-600 text-white ring-red-600'
                      : b.jumlah > 0 ? 'bg-amber-50 text-amber-800 ring-amber-200'
                      : 'bg-bone-100 text-on-surface-variant ring-bone-200'
                  }`}>
                    {b.jumlah} / {b.batas}
                  </span>
                  <span className="text-xs text-on-surface-variant">
                    {b.submitReason === 'auto_cheat' ? 'Dihentikan' : b.status === 'SEDANG_BERLANGSUNG' ? 'Masih ujian' : 'Selesai'}
                  </span>
                </span>
              </summary>
              <div className="bg-bone-50 px-5 py-4 sm:px-6">
                <DaftarKejadian kejadian={b.pelanggaran} />
                <Link to={`/dashboard/guru/rekap?ujianId=${b.ujianId}`} className="mt-3 inline-block text-sm font-semibold text-primary hover:underline">
                  Buka rekap ujian ini
                </Link>
                {b.status === 'SEDANG_BERLANGSUNG' && b.pelanggaran.some(k => k.tipe === 'PERANGKAT_LAIN') && (
                  <div className="mt-3"><IzinkanPerangkat ujianId={b.ujianId} sesiId={b.sesiId} nama={b.siswa} /></div>
                )}
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
