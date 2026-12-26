// Nama pelanggaran ujian untuk layar siswa, guru, dan admin.
const LABEL: Record<string, string> = {
  TAB_SWITCH: 'Berpindah tab atau aplikasi',
  FULLSCREEN_EXIT: 'Keluar layar penuh',
  WINDOW_BLUR: 'Membuka jendela lain',
  DEVTOOLS: 'Membuka alat pengembang',
  SCREENSHOT_ATTEMPT: 'Mencoba tangkap layar',
  PASTE_DETECTED: 'Menempel teks ke jawaban',
  AI_EXTENSION: 'Ekstensi atau skrip AI',
  PINTASAN_DIBLOKIR: 'Pintasan keluar diblokir',
  MASUK_ULANG: 'Membuka ulang halaman ujian',
  PERANGKAT_LAIN: 'Dibuka di perangkat lain',
};

export const labelPelanggaran = (tipe: string) => LABEL[tipe] ?? tipe;

/** Dicatat untuk guru dan admin, tetapi tidak menambah hitungan menuju batas. */
export const hanyaDicatat = (tipe: string) => ['PINTASAN_DIBLOKIR', 'MASUK_ULANG', 'PERANGKAT_LAIN'].includes(tipe);
