// Aturan pelanggaran ujian. Hitungan di server adalah yang berlaku; browser siswa
// hanya menampilkannya, sehingga muat ulang halaman tidak mengembalikan hitungan ke nol.
import { prisma } from './prisma';

/** Ujian dihentikan server saat jumlah pelanggaran mencapai angka ini. */
export const BATAS_PELANGGARAN = 3;

export const DIHITUNG = [
  'TAB_SWITCH', 'FULLSCREEN_EXIT', 'WINDOW_BLUR', 'DEVTOOLS',
  'SCREENSHOT_ATTEMPT', 'PASTE_DETECTED', 'AI_EXTENSION',
];
/** Dicatat untuk guru dan admin, tetapi tidak menghentikan ujian. */
const HANYA_DICATAT = ['PINTASAN_DIBLOKIR', 'MASUK_ULANG'];
// PERANGKAT_LAIN juga hanya dicatat, tetapi ditulis server sendiri (perangkatUjian.ts), bukan dilaporkan browser.

export const tipeDikenal = (tipe: unknown): tipe is string =>
  typeof tipe === 'string' && (DIHITUNG.includes(tipe) || HANYA_DICATAT.includes(tipe));

export const hitungPelanggaran = (sesiId: string) =>
  prisma.pelanggaran.count({ where: { sesiId, tipe: { in: DIHITUNG } } });

/**
 * Kapan kunci jawaban boleh dilihat siswa: setelah jadwal ujian ditutup DAN tidak ada lagi
 * siswa yang waktunya masih berjalan (siswa bisa mulai menjelang jadwal ditutup).
 */
export async function statusKunci(ujianId: string, tanggalSelesai: Date | null, durasi: number) {
  if (!tanggalSelesai) return { terbuka: false, dibukaAt: null };
  if (Date.now() <= tanggalSelesai.getTime()) return { terbuka: false, dibukaAt: tanggalSelesai };
  const terakhir = await prisma.sesiUjian.findFirst({
    where: { ujianId, status: 'SEDANG_BERLANGSUNG', mulaiAt: { not: null } },
    orderBy: { mulaiAt: 'desc' },
    select: { mulaiAt: true },
  });
  if (!terakhir || lewatWaktu(terakhir.mulaiAt, durasi)) return { terbuka: true, dibukaAt: null };
  return { terbuka: false, dibukaAt: new Date(batasWaktu(terakhir.mulaiAt, durasi)!.getTime() + TOLERANSI_MS) };
}

/** Toleransi jaringan setelah waktu habis sebelum server menolak jawaban. */
export const TOLERANSI_MS = 2 * 60 * 1000;

export function batasWaktu(mulaiAt: Date | null, durasiMenit: number): Date | null {
  return mulaiAt ? new Date(mulaiAt.getTime() + durasiMenit * 60 * 1000) : null;
}

export function lewatWaktu(mulaiAt: Date | null, durasiMenit: number): boolean {
  const batas = batasWaktu(mulaiAt, durasiMenit);
  return !!batas && Date.now() > batas.getTime() + TOLERANSI_MS;
}

/**
 * Pelanggaran 24 jam terakhir, dikelompokkan per siswa per ujian, terbaru di atas.
 * guruId null berarti semua ujian (admin).
 */
export async function pantauPelanggaran(guruId: string | null) {
  const sejak = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const sesi = await prisma.sesiUjian.findMany({
    where: {
      pelanggaran: { some: { timestamp: { gte: sejak } } },
      ...(guruId ? { ujian: { guruId } } : {}),
    },
    select: {
      id: true, status: true, submitReason: true,
      siswa: { select: { nama: true, kelas: { select: { nama: true } } } },
      ujian: { select: { id: true, judul: true, guru: { select: { nama: true } } } },
      pelanggaran: { orderBy: { timestamp: 'desc' }, select: { id: true, tipe: true, pesan: true, timestamp: true } },
    },
  });
  return sesi
    .map(s => ({
      sesiId: s.id,
      status: s.status,
      submitReason: s.submitReason,
      siswa: s.siswa.nama,
      kelas: s.siswa.kelas?.nama ?? '-',
      ujianId: s.ujian.id,
      ujian: s.ujian.judul,
      guru: s.ujian.guru?.nama ?? '-',
      jumlah: s.pelanggaran.filter(p => DIHITUNG.includes(p.tipe)).length,
      batas: BATAS_PELANGGARAN,
      pelanggaran: s.pelanggaran,
    }))
    .sort((a, b) => b.pelanggaran[0].timestamp.getTime() - a.pelanggaran[0].timestamp.getTime())
    .slice(0, 100);
}
