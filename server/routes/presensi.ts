import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRole } from '../middleware';
import { wajibAkses } from '../lib/aksesDashboard';
import { validate, PresensiGuruSchema, PresensiSiswaRfidSchema } from '../lib/validate';

// Upload foto presensi guru (datang/pulang)
const uploadsBase    = path.dirname(process.env.UPLOAD_PATH || path.join(__dirname, '../../uploads/berita'));
const presensiPath   = path.join(uploadsBase, 'presensi');
const uploadBaseUrl  = process.env.UPLOAD_BASE_URL || '';
if (!fs.existsSync(presensiPath)) fs.mkdirSync(presensiPath, { recursive: true });

const uploadPresensi = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, presensiPath),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      cb(null, `presensi-${Date.now()}${ext}`);
    },
  }),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB (sudah dikompres 640x480 JPEG 0.8)
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) cb(null, true);
    else cb(new Error('Format foto harus JPEG, PNG, atau WEBP'));
  },
});

const router = Router();

// Endpoint kiosk siswa: berisi nama dan NIS, jadi wajib kode akses kiosk (atau login admin/guru)
const aksesKioskSiswa = wajibAkses('siswa');
// Endpoint kiosk guru: berisi nama dan NIP
const aksesKioskGuru = wajibAkses('guru');

// ─────────────────────────────────────────────────────────────────────────────
// Utils
// ─────────────────────────────────────────────────────────────────────────────

/** Haversine — kembalikan jarak dalam meter antara dua koordinat */
function hitungJarakMeter(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const R = 6_371_000;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Periksa lokasi presensi guru. Lokasi wajib begitu admin mengisi koordinat sekolah;
 * tanpa ini batas jarak bisa dilewati dengan tidak mengirim koordinat.
 */
function tolakLokasi(
  cfg: { latitudeSekolah: number; longitudeSekolah: number; radiusMeter: number } | null,
  latitude?: number | null, longitude?: number | null
): { status: number; isi: Record<string, unknown> } | null {
  if (!cfg || cfg.latitudeSekolah === 0) return null; // koordinat sekolah belum diatur
  if (latitude == null || longitude == null) {
    return { status: 400, isi: { error: 'Lokasi perangkat wajib dikirim. Aktifkan izin lokasi lalu muat ulang halaman.' } };
  }
  const jarak = Math.round(hitungJarakMeter(latitude, longitude, cfg.latitudeSekolah, cfg.longitudeSekolah));
  if (jarak <= cfg.radiusMeter) return null;
  return {
    status: 403,
    isi: {
      error: `Anda berada di luar jangkauan sekolah.\n\nJarak Anda: ${jarak} meter\nBatas maksimal: ${cfg.radiusMeter} meter`,
      jarak,
      radiusMeter: cfg.radiusMeter,
    },
  };
}

// Mapping timezone Indonesia ke offset string untuk konstruksi Date
const TZ_OFFSETS: Record<string, string> = {
  'Asia/Jakarta':  '+07:00', // WIB
  'Asia/Makassar': '+08:00', // WITA
  'Asia/Jayapura': '+09:00', // WIT
};
const tzOffset = (tz: string) => TZ_OFFSETS[tz] || '+07:00';

/** Midnight lokal hari ini sebagai UTC Date, sesuai timezone sekolah.
 *  Server Hostinger UTC → tanpa ini "hari ini" bergeser. */
function tanggalHariIni(tz: string = 'Asia/Jakarta'): Date {
  const str = new Date().toLocaleDateString('en-CA', { timeZone: tz });
  return new Date(`${str}T00:00:00${tzOffset(tz)}`);
}

/** Format Date ke "HH.mm" sesuai timezone sekolah. */
function fmtTZ(d: Date, tz: string = 'Asia/Jakarta'): string {
  return d.toLocaleTimeString('id-ID', { timeZone: tz, hour: '2-digit', minute: '2-digit' });
}

/** Bangun target waktu masuk/pulang dalam timezone sekolah dari string "HH:mm". */
function buildTargetTZ(referensi: Date, hhmm: string, tz: string = 'Asia/Jakarta'): Date {
  const [jam, menit] = hhmm.split(':').map(Number);
  const dateStr = referensi.toLocaleDateString('en-CA', { timeZone: tz });
  return new Date(`${dateStr}T${String(jam).padStart(2, '0')}:${String(menit).padStart(2, '0')}:00${tzOffset(tz)}`);
}

/** Parse "HH:mm" → Date hari ini jam tersebut dalam timezone sekolah. */
function jamKeDate(hhmm: string, tz: string = 'Asia/Jakarta'): Date {
  return buildTargetTZ(new Date(), hhmm, tz);
}

// ─────────────────────────────────────────────────────────────────────────────
// Auto-Checkout Cron
// Dijalankan setiap menit. Guru yang belum pulang dan sudah lewat
// jam_pulang_default akan di-checkout otomatis.
// ─────────────────────────────────────────────────────────────────────────────

async function jalankanAutoCheckout(): Promise<void> {
  try {
    const cfg = await prisma.pengaturanPresensi.findFirst();
    if (!cfg) return;

    const tz = cfg.timezone || 'Asia/Makassar';
    const sekarang = new Date();
    const jamTrigger   = (cfg as any).jamAutoCheckoutTrigger;
    const jamSetPulang = (cfg as any).jamAutoCheckoutWaktu;

    // Fitur opsional — nonaktif kalau salah satu jam belum dikonfigurasi admin
    if (!jamTrigger || String(jamTrigger).trim() === '' || !jamSetPulang || String(jamSetPulang).trim() === '') {
      return;
    }

    const triggerDate = jamKeDate(jamTrigger, tz);
    if (sekarang < triggerDate) return;

    const waktuPulangOtomatis = jamKeDate(jamSetPulang, tz);

    const { count } = await prisma.presensiGuru.updateMany({
      where: {
        tanggal: tanggalHariIni(tz),
        waktuDatang: { not: null },
        waktuPulang: null,
        autoCheckout: false,
      },
      data: {
        waktuPulang: waktuPulangOtomatis,
        autoCheckout: true,
      },
    });

    if (count > 0) {
      console.log(`[AutoCheckout] ${count} guru di-checkout otomatis jam ${jamSetPulang} (trigger: ${jamTrigger})`);
    }
  } catch (err) {
    console.error('[AutoCheckout] Error:', err);
  }
}

export function startAutoCheckoutCron(): void {
  setInterval(jalankanAutoCheckout, 60_000);
  console.log('[AutoCheckout] Cron aktif — interval 1 menit');
}

// ─────────────────────────────────────────────────────────────────────────────
// Auto-Absent Cron
// Dijalankan setiap menit. Setelah jam_pulang_default:
//   - Guru yang belum absen → buat record PresensiGuru dengan autoAbsent=true
//   - Siswa yang belum absen & belum ada AbsensiSiswa → buat ALFA autoAbsent=true
// Hanya berjalan sekali per hari (dilacak via autoAbsentDoneDate).
// ─────────────────────────────────────────────────────────────────────────────

let autoAbsentDoneDate = '';

async function jalankanAutoAbsent(): Promise<void> {
  try {
    const cfg = await prisma.pengaturanPresensi.findFirst();
    if (!cfg) return;

    const tz       = cfg.timezone || 'Asia/Jakarta';
    const sekarang = new Date();
    const batas    = jamKeDate(cfg.jamPulangDefault, tz);

    if (sekarang < batas) return; // belum waktunya

    const hariIni = new Date().toLocaleDateString('en-CA', { timeZone: tz });
    if (autoAbsentDoneDate === hariIni) return; // sudah dijalankan hari ini

    const today    = tanggalHariIni(tz);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // ── Guru: buat record tidak hadir untuk yang belum ada record ──
    const semuaGuru = await prisma.guru.findMany({
      where: { user: { isActive: true } },
      select: { id: true },
    });
    const guruSudahAda = await prisma.presensiGuru.findMany({
      where: { tanggal: { gte: today, lt: tomorrow } },
      select: { guruId: true },
    });
    const guruSudahAadaSet = new Set(guruSudahAda.map((g: { guruId: string }) => g.guruId));
    const guruBelumHadir = semuaGuru.filter((g: { id: string }) => !guruSudahAadaSet.has(g.id));

    if (guruBelumHadir.length > 0) {
      await prisma.presensiGuru.createMany({
        data: guruBelumHadir.map((g: { id: string }) => ({
          guruId:      g.id,
          tanggal:     today,
          waktuDatang: null,
          waktuPulang: null,
          autoAbsent:  true,
          autoCheckout: false,
        })),
        skipDuplicates: true,
      });
      console.log(`[AutoAbsent] ${guruBelumHadir.length} guru ditandai tidak hadir`);
    }

    // ── Siswa: buat ALFA untuk yang belum ada PresensiSiswa maupun AbsensiSiswa ──
    const semuaSiswa = await prisma.siswa.findMany({
      where: { user: { isActive: true } },
      select: { id: true },
    });
    const siswaHadir = await prisma.presensiSiswa.findMany({
      where: { tanggal: { gte: today, lt: tomorrow } },
      select: { siswaId: true },
    });
    const siswaAbsensi = await prisma.absensiSiswa.findMany({
      where: { tanggal: { gte: today, lt: tomorrow } },
      select: { siswaId: true },
    });
    const siswaSudahAda = new Set([
      ...siswaHadir.map((s: { siswaId: string }) => s.siswaId),
      ...siswaAbsensi.map((s: { siswaId: string }) => s.siswaId),
    ]);
    const siswaBelumHadir = semuaSiswa.filter((s: { id: string }) => !siswaSudahAda.has(s.id));

    if (siswaBelumHadir.length > 0) {
      await prisma.absensiSiswa.createMany({
        data: siswaBelumHadir.map((s: { id: string }) => ({
          siswaId:    s.id,
          tanggal:    today,
          status:     'ALFA',
          autoAbsent: true,
        })),
        skipDuplicates: true,
      });
      console.log(`[AutoAbsent] ${siswaBelumHadir.length} siswa ditandai ALFA otomatis`);
    }

    autoAbsentDoneDate = hariIni;
  } catch (err) {
    console.error('[AutoAbsent] Error:', err);
  }
}

export function startAutoAbsentCron(): void {
  setInterval(jalankanAutoAbsent, 60_000);
  console.log('[AutoAbsent] Cron aktif — interval 1 menit');
}

// POST /api/presensi/auto-absent/trigger — SUPER_ADMIN: paksa jalankan auto-absent sekarang
router.post('/auto-absent/trigger', requireAuth, requireRole(['SUPER_ADMIN']), async (req, res, next) => {
  try {
    autoAbsentDoneDate = ''; // reset agar bisa jalan meski sudah dijalankan hari ini
    await jalankanAutoAbsent();
    res.json({ success: true, message: 'Auto-absent berhasil dijalankan' });
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// 1. GET /api/presensi/guru-list
// Daftar semua guru aktif + status presensi hari ini
// POST /api/presensi/upload/foto — Upload foto presensi (publik, dipanggil sebelum datang/pulang)
router.post('/upload/foto', aksesKioskGuru, uploadPresensi.single('foto'), async (req, res, next) => {
  try {
    if (!process.env.UPLOAD_PATH || !process.env.UPLOAD_BASE_URL) {
      return res.status(500).json({ error: 'UPLOAD_PATH atau UPLOAD_BASE_URL belum dikonfigurasi' });
    }
    if (!req.file) return res.status(400).json({ error: 'File foto tidak ditemukan' });
    const url = `${uploadBaseUrl}/uploads/presensi/${req.file.filename}`;
    res.json({ url });
  } catch (err) { next(err); }
});

// Digunakan oleh halaman kiosk untuk mengisi dropdown
// ─────────────────────────────────────────────────────────────────────────────

router.get('/guru-list', aksesKioskGuru, async (req, res, next) => {
  try {
    const cfg = await prisma.pengaturanPresensi.findFirst();
    const tz = cfg?.timezone || 'Asia/Makassar';
    const today = tanggalHariIni(tz);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const list = await prisma.guru.findMany({
      where: { user: { isActive: true } },
      select: {
        id: true,
        nama: true,
        nip: true,
        presensiGuru: {
          where: {
            tanggal: {
              gte: today,
              lt: tomorrow
            }
          },
          select: { waktuDatang: true, waktuPulang: true, autoCheckout: true },
        },
      },
      orderBy: { nama: 'asc' },
    });

    res.json(
      list.map((g: any) => {
        const presensi = g.presensiGuru[0];
        let keterlambatan = 0;
        if (presensi?.waktuDatang && cfg?.jamMasukDefault) {
          const target = buildTargetTZ(new Date(presensi.waktuDatang), cfg.jamMasukDefault, tz);
          keterlambatan = Math.max(0, Math.round((new Date(presensi.waktuDatang).getTime() - target.getTime()) / 60000));
        }
        return {
          id: g.id,
          nama: g.nama,
          nip: g.nip,
          statusHariIni: presensi ? {
            sudahDatang:    !!presensi.waktuDatang,
            sudahPulang:    !!presensi.waktuPulang,
            waktuDatang:    presensi.waktuDatang ? fmtTZ(new Date(presensi.waktuDatang), tz) : undefined,
            waktuPulang:    presensi.waktuPulang ? fmtTZ(new Date(presensi.waktuPulang), tz) : undefined,
            keterlambatan,
          } : { sudahDatang: false, sudahPulang: false, keterlambatan: 0 },
        };
      })
    );
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// 2a. GET /api/presensi/guru/cari?q=<NIP_atau_rfidKode>
// Digunakan kiosk guru untuk lookup by NIP atau RFID sebelum submit presensi
// ─────────────────────────────────────────────────────────────────────────────

router.get('/guru/cari', aksesKioskGuru, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.status(400).json({ error: 'NIP atau kode RFID wajib diisi' });

    const cfg = await prisma.pengaturanPresensi.findFirst();
    const tz = cfg?.timezone || 'Asia/Makassar';
    const today = tanggalHariIni(tz);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const guru = await prisma.guru.findFirst({
      where: { OR: [{ nip: q }, { rfidKode: q }] },
      include: {
        presensiGuru: {
          where: { tanggal: { gte: today, lt: tomorrow } },
          select: { waktuDatang: true, waktuPulang: true },
        },
      },
    });

    if (!guru) {
      return res.status(404).json({ error: `Guru dengan NIP/RFID "${q}" tidak ditemukan.` });
    }

    const presensi = guru.presensiGuru[0];
    res.json({
      id: guru.id,
      nama: guru.nama,
      nip: guru.nip,
      statusHariIni: presensi ? {
        sudahDatang: !!presensi.waktuDatang,
        sudahPulang: !!presensi.waktuPulang,
        waktuDatang: presensi.waktuDatang ? fmtTZ(new Date(presensi.waktuDatang), tz) : undefined,
        waktuPulang: presensi.waktuPulang ? fmtTZ(new Date(presensi.waktuPulang), tz) : undefined,
      } : { sudahDatang: false, sudahPulang: false },
    });
  } catch (err) { next(err); }
});

// Helper: resolve guruId dari body (bisa by guruId, nip, atau rfidKode)
async function resolveGuruId(body: any): Promise<{ guru: any; error?: string }> {
  const { guruId, nip, rfidKode } = body;
  if (guruId) {
    const guru = await prisma.guru.findUnique({ where: { id: guruId } });
    if (!guru) return { guru: null, error: 'Guru tidak ditemukan' };
    return { guru };
  }
  const q = nip ? String(nip).trim() : rfidKode ? String(rfidKode).trim() : '';
  if (!q) return { guru: null, error: 'guruId, nip, atau rfidKode wajib diisi' };
  const guru = await prisma.guru.findFirst({ where: { OR: [{ nip: q }, { rfidKode: q }] } });
  if (!guru) return { guru: null, error: `Guru dengan NIP/RFID "${q}" tidak ditemukan` };
  return { guru };
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. POST /api/presensi/guru/datang
// Body: { guruId | nip | rfidKode, latitude?, longitude?, fotoUrl? }
// ─────────────────────────────────────────────────────────────────────────────

router.post('/guru/datang', aksesKioskGuru, validate(PresensiGuruSchema), async (req, res, next) => {
  try {
    const { latitude, longitude, fotoUrl } = req.body;

    const { guru, error: lookupErr } = await resolveGuruId(req.body);
    if (!guru) return res.status(404).json({ error: lookupErr });
    const guruId = guru.id;

    const cfg = await prisma.pengaturanPresensi.findFirst();
    const tz = cfg?.timezone || 'Asia/Makassar';

    const tolak = tolakLokasi(cfg, latitude, longitude);
    if (tolak) return res.status(tolak.status).json(tolak.isi);

    const today = tanggalHariIni(tz);
    const existing = await prisma.presensiGuru.findUnique({
      where: { guruId_tanggal: { guruId, tanggal: today } },
    });

    if (existing?.waktuDatang) {
      return res.status(409).json({
        error: `${guru.nama} sudah mencatat kehadiran hari ini.`,
        waktuDatang: existing.waktuDatang,
      });
    }

    const record = await prisma.presensiGuru.upsert({
      where: { guruId_tanggal: { guruId, tanggal: today } },
      create:  { guruId, tanggal: today, waktuDatang: new Date(), fotoDatang: fotoUrl || null },
      update:  { waktuDatang: new Date(), fotoDatang: fotoUrl || null },
    });

    // Hitung keterlambatan (menit) dari jam masuk default
    let keterlambatan = 0;
    if (cfg?.jamMasukDefault && record.waktuDatang) {
      const target = buildTargetTZ(record.waktuDatang, cfg.jamMasukDefault, tz);
      keterlambatan = Math.max(0, Math.round((record.waktuDatang.getTime() - target.getTime()) / 60000));
    }

    res.json({ success: true, nama: guru.nama, waktuDatang: record.waktuDatang, keterlambatan });
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. POST /api/presensi/guru/pulang
// Body: { guruId | nip | rfidKode, latitude?, longitude?, fotoUrl? }
// ─────────────────────────────────────────────────────────────────────────────

router.post('/guru/pulang', aksesKioskGuru, validate(PresensiGuruSchema), async (req, res, next) => {
  try {
    const { latitude, longitude, fotoUrl } = req.body;

    const { guru, error: lookupErr } = await resolveGuruId(req.body);
    if (!guru) return res.status(404).json({ error: lookupErr });
    const guruId = guru.id;

    const cfg = await prisma.pengaturanPresensi.findFirst();
    const tz = cfg?.timezone || 'Asia/Makassar';

    const tolak = tolakLokasi(cfg, latitude, longitude);
    if (tolak) return res.status(tolak.status).json(tolak.isi);

    const today = tanggalHariIni(tz);
    const existing = await prisma.presensiGuru.findUnique({
      where: { guruId_tanggal: { guruId, tanggal: today } },
    });

    if (!existing?.waktuDatang) {
      return res.status(400).json({ error: `${guru.nama} belum mencatat kehadiran hari ini.` });
    }
    if (existing.waktuPulang) {
      return res.status(409).json({
        error: `${guru.nama} sudah mencatat kepulangan hari ini.`,
        waktuPulang: existing.waktuPulang,
      });
    }

    const record = await prisma.presensiGuru.update({
      where: { guruId_tanggal: { guruId, tanggal: today } },
      data: { waktuPulang: new Date(), fotoPulang: fotoUrl || null, autoCheckout: false },
    });

    // Hitung total jam kerja (menit)
    const totalMenit = record.waktuDatang
      ? Math.floor((record.waktuPulang!.getTime() - record.waktuDatang.getTime()) / 60_000)
      : 0;

    res.json({ success: true, nama: guru.nama, waktuDatang: record.waktuDatang, waktuPulang: record.waktuPulang, totalMenit });
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// 3c. GET /api/presensi/guru/recent - Recent activity hari ini untuk kiosk
// ─────────────────────────────────────────────────────────────────────────────

router.get('/guru/recent', aksesKioskGuru, async (req, res, next) => {
  try {
    const cfg = await prisma.pengaturanPresensi.findFirst();
    const tz = cfg?.timezone || 'Asia/Makassar';
    const jamMasukDefault = cfg?.jamMasukDefault || '07:00';
    const today = tanggalHariIni(tz);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const limit = Number(req.query.limit) || 10;

    const data = await prisma.presensiGuru.findMany({
      where: {
        tanggal: {
          gte: today,
          lt: tomorrow
        }
      },
      orderBy: { waktuDatang: 'desc' },
      take: limit,
      select: {
        id: true,
        waktuDatang: true,
        waktuPulang: true,
        autoCheckout: true,
        guru: { select: { nama: true, nip: true } },
      },
    });

    const result = data.map(p => {
      let keterlambatan = 0;
      let totalJam = 0;

      if (p.waktuDatang) {
        const targetMasuk = buildTargetTZ(p.waktuDatang, jamMasukDefault, tz);
        if (p.waktuDatang > targetMasuk) {
          keterlambatan = Math.floor((p.waktuDatang.getTime() - targetMasuk.getTime()) / 60_000);
        }
        if (p.waktuPulang) {
          totalJam = Math.floor((p.waktuPulang.getTime() - p.waktuDatang.getTime()) / 60_000);
        }
      }

      return {
        id: p.id,
        nama: p.guru.nama,
        nip: p.guru.nip,
        waktuDatang: p.waktuDatang ? fmtTZ(p.waktuDatang, tz) : null,
        waktuPulang: p.waktuPulang ? fmtTZ(p.waktuPulang, tz) : null,
        keterlambatan,
        totalJam,
        autoCheckout: p.autoCheckout,
      };
    });

    res.json(result);
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// 3d. GET /api/presensi/siswa/recent - Recent activity hari ini untuk kiosk
// ─────────────────────────────────────────────────────────────────────────────

router.get('/siswa/recent', aksesKioskSiswa, async (req, res, next) => {
  try {
    const cfg = await prisma.pengaturanPresensi.findFirst();
    const tz = cfg?.timezone || 'Asia/Makassar';
    const jamMasukDefault = cfg?.jamMasukDefault || '07:00';
    const today = tanggalHariIni(tz);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const limit = Number(req.query.limit) || 10;

    const data = await prisma.presensiSiswa.findMany({
      where: {
        tanggal: {
          gte: today,
          lt: tomorrow
        }
      },
      orderBy: { waktuDatang: 'desc' },
      take: limit,
      select: {
        id: true,
        waktuDatang: true,
        siswa: {
          select: {
            nama: true,
            kelasId: true,
            kelas: { select: { id: true, nama: true } },
          },
        },
      },
    });

    const result = data.map(p => {
      let tepatWaktu = true;
      let keterlambatan = 0;

      const targetMasuk = buildTargetTZ(p.waktuDatang, jamMasukDefault, tz);
      if (p.waktuDatang > targetMasuk) {
        tepatWaktu = false;
        keterlambatan = Math.floor((p.waktuDatang.getTime() - targetMasuk.getTime()) / 60_000);
      }

      return {
        id: p.id,
        nama: p.siswa.nama,
        kelas: p.siswa.kelas?.nama || '-',
        kelasId: p.siswa.kelasId || '',
        waktu: fmtTZ(p.waktuDatang, tz),
        tepatWaktu,
        keterlambatan,
      };
    });

    res.json(result);
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. GET /api/presensi/guru/dashboard
// Query: page, tanggal (YYYY-MM-DD) | bulan + tahun
// Respons: { data, total, page, totalPages }
// Kolom: no, nama, nip, waktuDatang, waktuPulang, durasi(menit), foto, autoCheckout, keterlambatan, totalJam
// ─────────────────────────────────────────────────────────────────────────────

router.get('/guru/dashboard', requireAuth, requireRole(['SUPER_ADMIN']), async (req, res, next) => {
  try {
    const page  = Math.max(1, Number(req.query.page) || 1);
    const limit = 15;
    const skip  = (page - 1) * limit;

    // Ambil cfg lebih dulu agar timezone dipakai untuk membangun filter tanggal
    const cfg = await prisma.pengaturanPresensi.findFirst();
    const jamMasukDefault = cfg?.jamMasukDefault || '07:00';
    const tz = cfg?.timezone || 'Asia/Makassar';

    let where: any = {};
    if (req.query.tanggal) {
      // Bangun tanggal dengan timezone sekolah agar cocok dengan data di DB
      where = { tanggal: new Date(`${String(req.query.tanggal)}T00:00:00${tzOffset(tz)}`) };
    } else if (req.query.bulan && req.query.tahun) {
      const y = Number(req.query.tahun);
      const m = Number(req.query.bulan);
      where = {
        tanggal: {
          gte: new Date(`${y}-${String(m).padStart(2,'0')}-01T00:00:00${tzOffset(tz)}`),
          lt:  new Date(`${m === 12 ? y+1 : y}-${String(m === 12 ? 1 : m+1).padStart(2,'0')}-01T00:00:00${tzOffset(tz)}`),
        },
      };
    } else {
      where = { tanggal: tanggalHariIni(tz) };
    }

    const [rows, total] = await Promise.all([
      prisma.presensiGuru.findMany({
        where,
        include: { guru: { select: { id: true, nama: true, nip: true } } },
        orderBy: [{ tanggal: 'desc' }, { waktuDatang: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.presensiGuru.count({ where }),
    ]);

    const data = rows.map((p: any, i: number) => {
      let keterlambatan = 0;
      let totalJam = 0;

      if (p.waktuDatang) {
        const targetMasuk = buildTargetTZ(p.waktuDatang, jamMasukDefault, tz);
        if (p.waktuDatang > targetMasuk) {
          keterlambatan = Math.floor((p.waktuDatang.getTime() - targetMasuk.getTime()) / 60_000);
        }
        if (p.waktuPulang) {
          totalJam = Math.floor((p.waktuPulang.getTime() - p.waktuDatang.getTime()) / 60_000);
        }
      }

      return {
        no:           skip + i + 1,
        id:           p.id,
        nama:         p.guru.nama,
        nip:          p.guru.nip,
        tanggal:      p.tanggal,
        waktuDatang:  p.waktuDatang,
        waktuPulang:  p.waktuPulang,
        autoCheckout: p.autoCheckout,
        autoAbsent:   (p as any).autoAbsent ?? false,
        fotoDatang:   p.fotoDatang,
        fotoPulang:   p.fotoPulang,
        durasi:       totalJam || null,
        keterlambatan,
        totalJam,
      };
    });

    res.json({ data, total, page, totalPages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// 5a. GET /api/presensi/siswa/cari?nis=xxx
// Lookup siswa by NIS (untuk kiosk) tanpa submit presensi
// ─────────────────────────────────────────────────────────────────────────────

router.get('/siswa/cari', aksesKioskSiswa, async (req, res, next) => {
  try {
    const q = (req.query.q || req.query.nis) ? String(req.query.q || req.query.nis).trim() : '';
    if (!q) return res.status(400).json({ error: 'NIS atau kode RFID wajib diisi' });

    const siswa = await prisma.siswa.findFirst({
      where: { OR: [{ nis: q }, { rfidKode: q }] },
      select: { id: true, nama: true, nis: true, kelas: { select: { nama: true } } },
    });

    if (!siswa) {
      return res.status(404).json({ error: `Siswa dengan NIS/RFID "${q}" tidak ditemukan.` });
    }

    res.json({
      id: siswa.id,
      nama: siswa.nama,
      nis: siswa.nis,
      kelas: siswa.kelas?.nama ?? '-',
    });
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// 5b. POST /api/presensi/siswa
// Body: { siswaId } atau { nis }
// Catat waktuDatang siswa
// ─────────────────────────────────────────────────────────────────────────────

router.post('/siswa', aksesKioskSiswa, validate(PresensiSiswaRfidSchema), async (req, res, next) => {
  try {
    const { siswaId, nis, rfidKode } = req.body;
    if (!siswaId && !nis && !rfidKode) {
      return res.status(400).json({ error: 'siswaId, nis, atau rfidKode wajib diisi' });
    }

    // Lookup siswa by ID, NIS, atau RFID
    let siswa;
    if (siswaId) {
      siswa = await prisma.siswa.findUnique({
        where: { id: siswaId },
        select: { id: true, nama: true, nis: true, kelas: { select: { nama: true } } },
      });
    } else {
      const q = nis ? String(nis).trim() : String(rfidKode).trim();
      siswa = await prisma.siswa.findFirst({
        where: { OR: [{ nis: q }, { rfidKode: q }] },
        select: { id: true, nama: true, nis: true, kelas: { select: { nama: true } } },
      });
    }

    if (!siswa) {
      return res.status(404).json({
        error: siswaId
          ? 'Siswa tidak ditemukan.'
          : `Siswa dengan NIS/RFID "${nis || rfidKode}" tidak ditemukan.`,
      });
    }

    const cfgSiswa = await prisma.pengaturanPresensi.findFirst();
    const today = tanggalHariIni(cfgSiswa?.timezone || 'Asia/Makassar');
    const existing = await prisma.presensiSiswa.findUnique({
      where: { siswaId_tanggal: { siswaId: siswa.id, tanggal: today } },
    });

    if (existing) {
      return res.status(409).json({
        sudahAbsen: true,
        nama:        siswa.nama,
        kelas:       siswa.kelas?.nama ?? '-',
        waktuDatang: existing.waktuDatang,
        error:       `${siswa.nama} sudah tercatat hadir hari ini.`,
      });
    }

    const record = await prisma.presensiSiswa.create({
      data: { siswaId: siswa.id, tanggal: today, waktuDatang: new Date() },
    });

    res.json({
      success: true,
      nama:        siswa.nama,
      nis:         siswa.nis,
      kelas:       siswa.kelas?.nama ?? '-',
      waktuDatang: record.waktuDatang,
    });
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// 6. GET /api/presensi/pengaturan  — publik (dibutuhkan kiosk)
// ─────────────────────────────────────────────────────────────────────────────

router.get('/pengaturan', async (req, res, next) => {
  try {
    // Kode akses tidak boleh ikut terkirim: endpoint ini terbuka untuk umum
    const cfg = await prisma.pengaturanPresensi.findFirst({
      omit: { kodeAksesGuru: true, kodeAksesSiswa: true, kodeAksesLapor: true },
    });
    res.json(cfg ?? {
      latitudeSekolah:        0,
      longitudeSekolah:       0,
      radiusMeter:            100,
      jamMasukDefault:        '07:00',
      jamPulangDefault:       '15:30',
      jamAutoCheckoutTrigger: '18:00',
      jamAutoCheckoutWaktu:   '14:50',
      timezone:               'Asia/Makassar',
    });
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// 7. PUT /api/presensi/pengaturan  — SUPER_ADMIN only
// Body: { latitudeSekolah, longitudeSekolah, radiusMeter, jamMasukDefault, jamPulangDefault, timezone }
// ─────────────────────────────────────────────────────────────────────────────

router.put('/pengaturan', requireAuth, requireRole(['SUPER_ADMIN']), async (req, res, next) => {
  try {
    const {
      koordinatSekolah, // Format: "-5.148011655370297, 119.54943519565128" (Google Maps)
      radiusMeter,
      jamMasukDefault,
      jamPulangDefault,
      jamAutoCheckoutTrigger,
      jamAutoCheckoutWaktu,
      timezone,
    } = req.body;

    // Parse koordinat dari format Google Maps
    let latitudeSekolah = 0;
    let longitudeSekolah = 0;

    if (koordinatSekolah && typeof koordinatSekolah === 'string') {
      const parts = koordinatSekolah.split(',').map(s => s.trim());
      if (parts.length === 2) {
        latitudeSekolah = Number(parts[0]);
        longitudeSekolah = Number(parts[1]);

        // Validasi range
        if (isNaN(latitudeSekolah) || isNaN(longitudeSekolah)) {
          return res.status(400).json({ error: 'Format koordinat tidak valid. Contoh: -5.148011, 119.549435' });
        }
        if (latitudeSekolah < -90 || latitudeSekolah > 90) {
          return res.status(400).json({ error: 'Latitude harus antara -90 dan 90' });
        }
        if (longitudeSekolah < -180 || longitudeSekolah > 180) {
          return res.status(400).json({ error: 'Longitude harus antara -180 dan 180' });
        }
      } else {
        return res.status(400).json({ error: 'Format koordinat tidak valid. Gunakan format: latitude, longitude' });
      }
    }

    const validTimezones = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'];
    const payload = {
      latitudeSekolah,
      longitudeSekolah,
      radiusMeter:            Number(radiusMeter) || 100,
      jamMasukDefault:        String(jamMasukDefault  || '07:00').trim(),
      jamPulangDefault:       String(jamPulangDefault || '15:30').trim(),
      // Opsional — kosongkan untuk menonaktifkan auto-checkout (lihat jalankanAutoCheckout)
      jamAutoCheckoutTrigger: String(jamAutoCheckoutTrigger ?? '').trim(),
      jamAutoCheckoutWaktu:   String(jamAutoCheckoutWaktu   ?? '').trim(),
      timezone:               validTimezones.includes(timezone) ? timezone : 'Asia/Makassar',
    };

    const existing = await prisma.pengaturanPresensi.findFirst();
    const data = existing
      ? await prisma.pengaturanPresensi.update({ where: { id: existing.id }, data: payload })
      : await prisma.pengaturanPresensi.create({ data: payload });

    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN ENDPOINTS
// ─────────────────────────────────────────────────────────────────────────────

// 8. GET /api/presensi/siswa/dashboard — SUPER_ADMIN
// Query: page, tanggal | bulan + tahun, search (nama/nis)

router.get('/siswa/dashboard', requireAuth, requireRole(['SUPER_ADMIN']), async (req, res, next) => {
  try {
    const page   = Math.max(1, Number(req.query.page) || 1);
    const limit  = 15;
    const skip   = (page - 1) * limit;
    const search = String(req.query.search || '').trim();

    const cfgSiswa2 = await prisma.pengaturanPresensi.findFirst();
    const tzSiswa   = cfgSiswa2?.timezone || 'Asia/Makassar';

    let tanggalWhere: any = {};
    if (req.query.tanggal) {
      tanggalWhere = { tanggal: new Date(`${String(req.query.tanggal)}T00:00:00${tzOffset(tzSiswa)}`) };
    } else if (req.query.bulan && req.query.tahun) {
      const y = Number(req.query.tahun);
      const m = Number(req.query.bulan);
      tanggalWhere = {
        tanggal: {
          gte: new Date(`${y}-${String(m).padStart(2,'0')}-01T00:00:00${tzOffset(tzSiswa)}`),
          lt:  new Date(`${m === 12 ? y+1 : y}-${String(m === 12 ? 1 : m+1).padStart(2,'0')}-01T00:00:00${tzOffset(tzSiswa)}`),
        },
      };
    } else {
      tanggalWhere = { tanggal: tanggalHariIni(tzSiswa) };
    }

    const siswaWhere = search
      ? { OR: [{ nama: { contains: search } }, { nis: { contains: search } }] }
      : undefined;

    const where: any = {
      ...tanggalWhere,
      ...(siswaWhere ? { siswa: siswaWhere } : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.presensiSiswa.findMany({
        where,
        include: {
          siswa: { select: { id: true, nama: true, nis: true, kelas: { select: { nama: true } } } },
        },
        orderBy: [{ tanggal: 'desc' }, { waktuDatang: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.presensiSiswa.count({ where }),
    ]);

    const data = rows.map((p: any, i: number) => ({
      no:          skip + i + 1,
      id:          p.id,
      nis:         p.siswa.nis,
      nama:        p.siswa.nama,
      kelas:       p.siswa.kelas?.nama ?? '-',
      tanggal:     p.tanggal,
      waktuDatang: p.waktuDatang,
    }));

    res.json({ data, total, page, totalPages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

// 9. PATCH /api/presensi/guru/:id — SUPER_ADMIN (koreksi manual)
// Body: { waktuDatang?, waktuPulang? }

router.patch('/guru/:id', requireAuth, requireRole(['SUPER_ADMIN']), async (req, res, next) => {
  try {
    const { waktuDatang, waktuPulang } = req.body;

    const existing = await prisma.presensiGuru.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Data presensi tidak ditemukan' });

    // Saat admin mengedit, hapus flag autoAbsent (record sudah dikurasi manual)
    const data: any = { autoCheckout: false, autoAbsent: false };
    if (waktuDatang !== undefined) data.waktuDatang = waktuDatang ? new Date(waktuDatang) : null;
    if (waktuPulang !== undefined) data.waktuPulang = waktuPulang ? new Date(waktuPulang) : null;

    const updated = await prisma.presensiGuru.update({
      where: { id: req.params.id },
      data,
    });

    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
});

// 10. DELETE /api/presensi/guru/:id — SUPER_ADMIN

router.delete('/guru/:id', requireAuth, requireRole(['SUPER_ADMIN']), async (req, res, next) => {
  try {
    await prisma.presensiGuru.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) { next(err); }
});

// 11. DELETE /api/presensi/siswa/:id — SUPER_ADMIN

router.delete('/siswa/:id', requireAuth, requireRole(['SUPER_ADMIN']), async (req, res, next) => {
  try {
    await prisma.presensiSiswa.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) { next(err); }
});

// GET /api/presensi/siswa/stats — statistik hari ini untuk kiosk
router.get('/siswa/stats', aksesKioskSiswa, async (req, res, next) => {
  try {
    const cfgStats = await prisma.pengaturanPresensi.findFirst();
    const today = tanggalHariIni(cfgStats?.timezone || 'Asia/Jakarta');
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Total siswa
    const totalSiswa = await prisma.siswa.count();

    // Hadir hari ini
    const hadirCount = await prisma.presensiSiswa.count({
      where: {
        tanggal: {
          gte: today,
          lt: tomorrow
        }
      }
    });

    // Per kelas summary
    const kelasList = await prisma.kelas.findMany({
      select: {
        id: true,
        nama: true,
        _count: { select: { siswa: true } },
        siswa: {
          select: {
            id: true,
            presensiSiswa: {
              where: {
                tanggal: {
                  gte: today,
                  lt: tomorrow
                }
              },
              select: { id: true }
            }
          }
        }
      },
      orderBy: { nama: 'asc' }
    });

    const kelasSummary = kelasList.map(k => ({
      id: k.id,
      nama: k.nama,
      totalSiswa: k._count.siswa,
      hadirCount: k.siswa.filter(s => s.presensiSiswa.length > 0).length
    }));

    res.json({ totalSiswa, hadirCount, kelasSummary });
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────────────────
// 3f. GET /api/presensi/siswa/belum-hadir - Siswa yang belum hadir hari ini
// ─────────────────────────────────────────────────────────────────────────────

router.get('/siswa/belum-hadir', aksesKioskSiswa, async (req, res, next) => {
  try {
    const cfgBelum = await prisma.pengaturanPresensi.findFirst();
    const today = tanggalHariIni(cfgBelum?.timezone || 'Asia/Jakarta');
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const kelasId = req.query.kelasId as string | undefined;

    // Query siswa yang belum hadir
    const siswaList = await prisma.siswa.findMany({
      where: {
        ...(kelasId && kelasId !== 'ALL' ? { kelasId } : {}),
        presensiSiswa: {
          none: {
            tanggal: {
              gte: today,
              lt: tomorrow
            }
          }
        }
      },
      select: {
        id: true,
        nama: true,
        kelas: {
          select: {
            id: true,
            nama: true,
            tingkat: true,
          }
        }
      },
      orderBy: [{ kelas: { tingkat: 'asc' } }, { kelas: { nama: 'asc' } }, { nama: 'asc' }],
    });

    const result = siswaList.map(s => ({
      id: s.id,
      nama: s.nama,
      kelas: s.kelas?.nama || '-',
      kelasId: s.kelas?.id || ''
    }));

    res.json(result);
  } catch (err) { next(err); }
});

// GET /api/presensi/server-time — waktu server untuk sinkronisasi kiosk
router.get('/server-time', async (_req, res, next) => {
  try {
    const cfg = await prisma.pengaturanPresensi.findFirst();
    const tz  = cfg?.timezone || 'Asia/Makassar';
    const now = new Date();
    res.json({
      iso:       now.toISOString(),
      timestamp: now.getTime(),
      timezone:  tz,
      formatted: now.toLocaleTimeString('id-ID', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    });
  } catch (err) { next(err); }
});

export default router;
