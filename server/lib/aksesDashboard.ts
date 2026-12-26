// server/lib/aksesDashboard.ts
// Kode akses untuk dashboard publik (kehadiran, potensi, tugas), kiosk presensi, dan form lapor.
import { createHash } from 'crypto';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from './prisma';

const KODE_BAWAAN = '112233';
export type JenisAkses = 'dashboard' | 'siswa' | 'guru' | 'lapor';

// Kiosk menyala berhari-hari di sekolah, jadi tokennya panjang. Semua token hangus begitu kode diganti.
const MASA_BERLAKU: Record<JenisAkses, 28800 | 2592000> = {
  dashboard: 28800, lapor: 28800,   // 8 jam
  siswa: 2592000,   guru: 2592000,  // 30 hari
};

// Kunci berbeda per jenis dan dari token login, supaya token tidak bisa saling dipertukarkan
const kunci = (jenis: JenisAkses) => `${process.env.JWT_SECRET}:akses-${jenis}`;

export const tabelBelumAda = (err: any) =>
  err?.code === 'P2021' || /doesn'?t exist|does not exist/i.test(String(err?.message || ''));

const sidik = (jenis: JenisAkses, kode: string) => createHash('sha256').update(`${kunci(jenis)}:${kode}`).digest('hex');

/** Kode yang berlaku. Memakai kode bawaan bila admin belum mengubahnya atau tabelnya belum dibuat. */
export async function ambilKodeDashboard(): Promise<string> {
  try {
    const baris = await prisma.aksesDashboard.findUnique({ where: { id: 1 } });
    return baris?.kode || KODE_BAWAAN;
  } catch (err) {
    if (tabelBelumAda(err)) return KODE_BAWAAN;
    throw err;
  }
}

export async function simpanKodeDashboard(kode: string): Promise<void> {
  if (kode === await ambilKodeDashboard()) return;
  try {
    await prisma.aksesDashboard.upsert({ where: { id: 1 }, create: { id: 1, kode }, update: { kode } });
  } catch (err) {
    if (!tabelBelumAda(err)) throw err;
    throw Object.assign(
      new Error('Kode dashboard belum bisa diubah: tabel AksesDashboard belum dibuat. Jalankan migrasi 20261226000000_akses_dashboard di phpMyAdmin.'),
      { status: 503 }
    );
  }
}

/** Kode yang berlaku untuk jenis ini; null berarti admin belum mengaturnya. */
export async function kodeBerlaku(jenis: JenisAkses): Promise<string | null> {
  if (jenis === 'dashboard') return ambilKodeDashboard();
  const cfg = await prisma.pengaturanPresensi.findFirst();
  const kode = { siswa: cfg?.kodeAksesSiswa, guru: cfg?.kodeAksesGuru, lapor: cfg?.kodeAksesLapor }[jenis];
  return kode || null;
}

/** Token ikut hangus begitu admin mengganti kode, karena membawa sidik kode saat dibuat. */
export const buatTokenAkses = (jenis: JenisAkses, kode: string) =>
  jwt.sign({ sidik: sidik(jenis, kode) }, kunci(jenis), { expiresIn: MASA_BERLAKU[jenis] });

/**
 * Loloskan admin/guru yang login (res.locals.staf = true) atau pemegang token kode akses (header x-akses-<jenis>).
 * Kiosk guru hanya meloloskan admin: guru yang login tetap harus absen lewat kiosk berkode.
 */
export const wajibAkses = (jenis: JenisAkses) => async (req: Request, res: Response, next: NextFunction) => {
  res.set('Cache-Control', 'private, no-store');

  const tokenLogin = req.cookies?.token || req.headers.authorization?.replace(/^Bearer /, '');
  if (tokenLogin) {
    try {
      const user = jwt.verify(tokenLogin, process.env.JWT_SECRET!) as { role?: string };
      if (user.role === 'SUPER_ADMIN' || (user.role === 'GURU' && jenis !== 'guru')) {
        res.locals.staf = true;
        return next();
      }
    } catch { /* token login tidak berlaku: lanjut periksa kode akses */ }
  }

  let isi: { sidik?: string };
  try {
    isi = jwt.verify(String(req.headers[`x-akses-${jenis}`] || ''), kunci(jenis)) as { sidik?: string };
  } catch {
    return res.status(401).json({ error: 'Masukkan kode akses untuk membuka halaman ini' });
  }

  try {
    const kode = await kodeBerlaku(jenis);
    if (!kode || isi.sidik !== sidik(jenis, kode)) {
      return res.status(401).json({ error: 'Kode akses sudah diganti. Masukkan kode yang baru' });
    }
    next();
  } catch (err) { next(err); }
};
