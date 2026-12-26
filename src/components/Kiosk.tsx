import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, Clock, Home, IdCard, RefreshCw } from 'lucide-react';
import { useSiteConfig } from '../hooks/useSiteConfig';
import { ErrorState } from './ui/ErrorState';
import { Lambang } from './SiteHeader';

// Bagian bersama kiosk presensi guru dan siswa
const KARTU = 'rounded-3xl bg-white shadow-sm ring-1 ring-bone-200';

export const INPUT_KIOSK =
  'w-full rounded-2xl border-2 border-bone-300 bg-bone-50 px-5 py-4 text-center text-xl font-semibold text-ink outline-none transition placeholder:font-normal placeholder:text-ink/40 focus:border-navy-700 focus:bg-white focus:ring-4 focus:ring-navy-700/10 disabled:opacity-60';

/** Kerangka: pita navi berisi identitas sekolah dan jam besar; isi menimpa bagian bawah pita. */
export function KioskLayout({ judul, sekarang, zona, children }: {
  judul: string; sekarang: Date; zona: string; children: React.ReactNode;
}) {
  const cfg  = useSiteConfig();
  const nama = cfg.namaSekolah || 'Portal Sekolah';
  return (
    <div className="min-h-screen bg-bone-50 font-body text-ink/80 antialiased">
      <header className="relative isolate overflow-hidden bg-gradient-to-br from-navy-700 via-navy-900 to-navy-950 pb-24 text-white">
        <div className="absolute inset-0 -z-10 bg-kawung text-white opacity-[0.05]" aria-hidden="true" />
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Lambang logoUrl={cfg.logoUrl} nama={nama} className="h-11 w-11" />
            <div className="min-w-0">
              <p className="truncate font-display font-bold leading-tight">{nama}</p>
              <h1 className="text-sm text-bone-300">{judul}</h1>
            </div>
          </div>
          <Link to="/" className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-sm font-semibold transition hover:bg-white/10">
            <Home className="h-4 w-4" aria-hidden="true" /> <span className="sr-only sm:not-sr-only">Beranda</span>
          </Link>
        </div>
        <div className="px-4 pt-2 text-center">
          <p className="font-display text-5xl font-extrabold tabular-nums tracking-tight sm:text-6xl">
            {sekarang.toLocaleTimeString('id-ID', { timeZone: zona, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </p>
          <p className="mt-1 text-bone-200">
            {sekarang.toLocaleDateString('id-ID', { timeZone: zona, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
      </header>
      <main className="relative z-10 mx-auto -mt-16 max-w-6xl space-y-6 px-4 pb-12 sm:px-6">{children}</main>
    </div>
  );
}

/** Kartu scan/ketik nomor di tengah layar. */
export function KotakScan({ nomor, children }: { nomor: 'NIS' | 'NIP'; children: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-xl space-y-5 rounded-3xl bg-white p-6 shadow-xl ring-1 ring-bone-200 sm:p-8">
      <div className="flex items-center gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-navy-50 text-navy-700"><IdCard className="h-6 w-6" /></span>
        <div>
          <h2 className="font-display text-lg font-bold text-ink sm:text-xl">Scan RFID atau Masukkan {nomor}</h2>
          <p className="text-sm text-ink/60">Tempelkan kartu ke scanner, atau ketik {nomor} lalu Enter.</p>
        </div>
      </div>
      {children}
    </section>
  );
}

export function AngkaKiosk({ hadir, belum, total, sebutan }: { hadir: number; belum: number; total: number; sebutan: string }) {
  return (
    <div className="mx-auto grid max-w-xl grid-cols-3 gap-3 sm:gap-4">
      {[
        { label: 'Hadir',       nilai: hadir, warna: 'text-green-700' },
        { label: 'Belum Hadir', nilai: belum, warna: 'text-red-700' },
        { label: `Total ${sebutan}`, nilai: total, warna: 'text-navy-700' },
      ].map(a => (
        <div key={a.label} className={`${KARTU} p-4 text-center`}>
          <p className={`font-display text-3xl font-extrabold tabular-nums ${a.warna}`}>{a.nilai}</p>
          <p className="mt-1 text-xs font-semibold text-ink/60">{a.label}</p>
        </div>
      ))}
    </div>
  );
}

export type StatusHadir = 'semua' | 'hadir' | 'belum_hadir';
const WARNA_STATUS: Record<StatusHadir, string> = {
  semua: 'bg-navy-700 text-white', hadir: 'bg-green-700 text-white', belum_hadir: 'bg-red-700 text-white',
};

/** Tabel rekap hari ini: filter status, muat ulang, dan keadaan memuat/gagal/kosong. */
export function RekapKiosk({ judul, status, onStatus, jumlah, filter, memuat, error, onMuat, kolom, kosong, children }: {
  judul: string;
  status: StatusHadir; onStatus: (s: StatusHadir) => void;
  jumlah: Record<StatusHadir, number>;
  filter?: React.ReactNode;
  memuat: boolean; error: string; onMuat: () => void;
  kolom: string[]; // kolom kedua (nama) rata kiri
  kosong: string | null;
  children: React.ReactNode;
}) {
  return (
    <section className={`${KARTU} overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-bone-200 px-5 py-4">
        <h2 className="font-display text-lg font-bold text-ink">{judul}</h2>
        <div className="flex flex-wrap items-center gap-2">
          {filter}
          <div className="flex rounded-full bg-bone-100 p-1 text-xs font-semibold" role="group" aria-label="Filter status">
            {([['semua', 'Semua'], ['hadir', 'Hadir'], ['belum_hadir', 'Belum']] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => onStatus(k)}
                aria-pressed={status === k}
                className={`rounded-full px-3 py-1.5 transition ${status === k ? WARNA_STATUS[k] : 'text-ink/70 hover:text-ink'}`}
              >
                {label} ({jumlah[k]})
              </button>
            ))}
          </div>
          <button type="button" onClick={onMuat} disabled={memuat} aria-label="Muat ulang rekap" title="Muat ulang"
            className="rounded-full p-2 text-navy-700 transition hover:bg-bone-100 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${memuat ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={onMuat} />
      ) : memuat || kosong ? (
        <p className="flex flex-col items-center gap-3 px-6 py-14 text-center text-sm text-ink/60" role="status">
          {memuat && <span className="h-7 w-7 animate-spin rounded-full border-4 border-navy-200 border-t-navy-700" aria-hidden="true" />}
          {memuat ? 'Memuat data...' : kosong}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="bg-bone-100 text-xs font-semibold text-ink/60">
                {kolom.map((k, i) => <th key={k} scope="col" className={`px-4 py-3 ${i === 1 ? 'text-left' : 'text-center'}`}>{k}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-bone-200">{children}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const WARNA_LENCANA = {
  hijau: 'bg-green-50 text-green-700', merah: 'bg-red-50 text-red-700', navi: 'bg-navy-50 text-navy-700',
};
export function Lencana({ warna, children }: { warna: keyof typeof WARNA_LENCANA; children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${WARNA_LENCANA[warna]}`}>{children}</span>;
}
export const Strip = () => <span className="text-ink/30">—</span>;

/** Layar berhasil; ditutup otomatis oleh halaman pemanggil. */
export function BerhasilKiosk({ judul, nama, keterangan, jam, children }: {
  judul: string; nama: string; keterangan: string; jam: string; children?: React.ReactNode;
}) {
  return (
    <div className="!m-0 fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm">
      <div role="alert" className="w-full max-w-md rounded-3xl bg-white p-8 text-center font-body shadow-2xl animate-in fade-in zoom-in duration-300 sm:p-10">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-green-50 text-green-700"><CheckCircle className="h-12 w-12" /></span>
        <p className="mt-5 font-display text-3xl font-extrabold text-ink">{judul}</p>
        <p className="mt-3 text-xl font-semibold text-navy-700">{nama}</p>
        <p className="mt-1 text-sm text-ink/60">{keterangan}</p>
        <p className="mt-5 inline-flex items-center gap-3 rounded-2xl bg-bone-100 px-6 py-3 font-display text-2xl font-bold tabular-nums text-ink">
          <Clock className="h-5 w-5 text-navy-700" aria-hidden="true" /> {jam}
        </p>
        {children}
      </div>
    </div>
  );
}
