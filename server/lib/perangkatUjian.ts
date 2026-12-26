// Satu sesi ujian hanya boleh dikerjakan dari satu perangkat (browser).
// Perangkat pertama yang membuka soal memegang sesi sampai selesai atau dilepas guru.
import { Request } from 'express';
import { prisma } from './prisma';
import { tabelBelumAda } from './aksesDashboard';

export const PESAN_PERANGKAT_LAIN =
  'Ujian ini sedang dikerjakan di perangkat lain. Lanjutkan di perangkat itu, atau minta guru mengizinkan pindah perangkat.';
const PESAN_TABEL =
  'Kunci perangkat belum aktif: tabel PerangkatUjian belum dibuat. Jalankan migrasi 20261227000000_perangkat_ujian di phpMyAdmin.';

let sudahDiperingatkan = false;
function tabelHilang(err: unknown): boolean {
  if (!tabelBelumAda(err)) return false;
  if (!sudahDiperingatkan) console.error(`[ujian] ${PESAN_TABEL}`);
  sudahDiperingatkan = true;
  return true;
}

/**
 * true bila permintaan ini boleh menyentuh sesi.
 * klaim = perangkat ini mengambil sesi yang belum dipegang siapa pun (hanya saat memuat soal).
 */
export async function perangkatBoleh(req: Request, sesiId: string, klaim = false): Promise<boolean> {
  const perangkat = req.get('x-perangkat') ?? '';
  const sah = /^[0-9a-f-]{36}$/i.test(perangkat);
  const cari = () => prisma.perangkatUjian.findUnique({ where: { sesiId } });
  try {
    let pemegang = await cari();
    if (!pemegang && klaim && sah) {
      try {
        pemegang = await prisma.perangkatUjian.create({ data: { sesiId, perangkat } });
      } catch (err: any) {
        // Dua perangkat membuka bersamaan: yang tercatat lebih dulu yang berlaku.
        if (err?.code !== 'P2002') throw err;
        pemegang = await cari();
      }
    }
    if (!pemegang) return !klaim;
    return sah && pemegang.perangkat === perangkat;
  } catch (err) {
    // Ujian tidak boleh macet hanya karena migrasi belum dijalankan.
    if (tabelHilang(err)) return true;
    throw err;
  }
}

/** Catat percobaan membuka dari perangkat lain, paling banyak sekali per menit. Tidak menambah hitungan pelanggaran. */
export async function catatPerangkatLain(sesiId: string): Promise<void> {
  const baru = await prisma.pelanggaran.findFirst({
    where: { sesiId, tipe: 'PERANGKAT_LAIN', timestamp: { gte: new Date(Date.now() - 60_000) } },
    select: { id: true },
  });
  if (baru) return;
  await prisma.pelanggaran.create({
    data: { sesiId, tipe: 'PERANGKAT_LAIN', pesan: 'Akun siswa mencoba membuka ujian ini dari perangkat lain. Ditolak.' },
  });
}

/** Lepas kunci, sehingga perangkat berikutnya yang membuka ujian menjadi pemegangnya. */
export async function lepasPerangkat(sesiId: string): Promise<void> {
  try {
    await prisma.perangkatUjian.deleteMany({ where: { sesiId } });
  } catch (err) {
    if (!tabelHilang(err)) throw err;
    throw Object.assign(new Error(PESAN_TABEL), { status: 503 });
  }
}
