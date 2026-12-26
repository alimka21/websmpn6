// server/lib/aksesDashboard.ts
// Kode akses untuk dashboard publik (kehadiran, potensi, tugas).
import { createHash } from 'crypto';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from './prisma';

const KODE_BAWAAN = '112233';
const HEADER = 'x-akses-dashboard';
// Kunci berbeda dari token login, supaya token dashboard tidak bisa dipakai sebagai token login
const KUNCI = `${process.env.JWT_SECRET}:akses-dashboard`;

const tabelBelumAda = (err: any) =>
  err?.code === 'P2021' || /doesn'?t exist|does not exist/i.test(String(err?.message || ''));

const sidik = (kode: string) => createHash('sha256').update(`${KUNCI}:${kode}`).digest('hex');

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

/** Token 8 jam. Ikut hangus begitu admin mengganti kode, karena membawa sidik kode saat dibuat. */
export const buatTokenDashboard = (kode: string) =>
  jwt.sign({ sidik: sidik(kode) }, KUNCI, { expiresIn: '8h' });

/** Loloskan admin/guru yang login (res.locals.staf = true) atau pemegang token kode akses. */
export const wajibAksesDashboard = async (req: Request, res: Response, next: NextFunction) => {
  res.set('Cache-Control', 'private, no-store');

  const tokenLogin = req.cookies?.token || req.headers.authorization?.replace(/^Bearer /, '');
  if (tokenLogin) {
    try {
      const user = jwt.verify(tokenLogin, process.env.JWT_SECRET!) as { role?: string };
      if (user.role === 'SUPER_ADMIN' || user.role === 'GURU') {
        res.locals.staf = true;
        return next();
      }
    } catch { /* token login tidak berlaku: lanjut periksa kode akses */ }
  }

  let isi: { sidik?: string };
  try {
    isi = jwt.verify(String(req.headers[HEADER] || ''), KUNCI) as { sidik?: string };
  } catch {
    return res.status(401).json({ error: 'Masukkan kode akses untuk membuka dashboard' });
  }

  try {
    if (isi.sidik !== sidik(await ambilKodeDashboard())) {
      return res.status(401).json({ error: 'Kode akses sudah diganti. Masukkan kode yang baru' });
    }
    next();
  } catch (err) { next(err); }
};
