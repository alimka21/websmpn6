# REQ-002: Sistem Ujian

**Status:** ✅ Implemented  
**Last Updated:** 2026-12-26

---

## 📌 Overview

Sistem ujian online dengan anti-cheat, timer, auto-submit, dan laporan nilai.

---

## 🎯 Functional Requirements

### FR-002.1: Buat Ujian (Guru)
- Form: judul, mata pelajaran, tipe ujian, durasi (menit), tanggal mulai/selesai
- Pilih kelas target (multiple select)
- Setting: acak soal, acak opsi, tampilkan pembahasan, tampilkan nilai
- Auto-create sesi ujian untuk semua siswa di kelas terpilih

**File:** `src/pages/dashboard/guru/BuatUjian.tsx`

### FR-002.2: Kelola Soal
- Tambah soal: Pilihan Ganda (PG) atau Essay
- PG: 2-5 opsi, tandai jawaban benar
- Essay: Teks bebas, penilaian manual
- Import soal dari Excel (bulk upload)
- Edit/Delete soal

**File:** `src/pages/dashboard/guru/KelolaSoal.tsx`

### FR-002.3: Kerjakan Ujian (Siswa)
- **Pre-exam screen:**
  - Instruksi ujian
  - Tombol "Mulai dalam Layar Penuh" (fullscreen required)
  - Timer countdown
- **During exam:**
  - Navigasi soal (prev/next, jump to number)
  - Auto-save jawaban (debounce 500ms)
  - Timer warning (5 menit terakhir → kuning, 1 menit → merah)
  - Anti-cheat monitoring
- **Auto-submit:** Saat waktu habis atau pelanggaran >= 3x

**File:** `src/pages/exam/TakeExam.tsx`

### FR-002.4: Anti-Cheat System
- **Mulai:** ujian terbuka di tab yang sama, layar penuh dan alarm diaktifkan dari klik tombol mulai (`ExamList`).
- **Dihitung (batas 3):** pindah tab, jendela atau aplikasi lain, keluar layar penuh, DevTools, klik oleh skrip atau ekstensi. Satu kejadian dihitung satu kali.
- **Hanya dicatat:** pintasan yang diblokir (`PINTASAN_DIBLOKIR`) dan membuka ulang halaman ujian (`MASUK_ULANG`).
- **Tindakan:** alarm berulang selama siswa berada di luar halaman ujian, peringatan di layar, lalu catatan ke server. Kiriman yang gagal disimpan dan dikirim ulang.
- **Server yang menentukan:** server menghitung pelanggaran, mengakhiri ujian pada pelanggaran ke-3, dan menolak jawaban (409) setelah ujian selesai atau 2 menit setelah batas waktu.
- **Satu tab:** Web Locks mencegah ujian yang sama terbuka di dua tab pada satu browser.
- **Satu perangkat:** browser pertama yang memuat soal memegang sesi (tabel `PerangkatUjian`, header `X-Perangkat`). Perangkat lain ditolak (423) dan dicatat sebagai `PERANGKAT_LAIN`, tanpa menambah hitungan pelanggaran.
- **Pindah perangkat:** guru pemilik ujian atau admin menekan "Izinkan pindah perangkat" di panel pelanggaran atau Rekap Nilai (`POST /api/guru/ujian/:id/sesi/:sesiId/izinkan-perangkat`). Jawaban dan sisa waktu tetap. Perangkat berikutnya yang membuka ujian menjadi pemegang baru.
- **Migrasi:** `20261227000000_perangkat_ujian` dijalankan manual di phpMyAdmin. Tanpa tabel itu ujian tetap berjalan, tetapi kunci perangkat tidak aktif.
- **Pemantauan:** `GET /api/guru/pelanggaran-ujian` (24 jam terakhir, diperbarui tiap 15 detik). Guru melihat ujian miliknya, admin melihat semua. Rincian per siswa ada di Rekap Nilai.

**Batasan browser**
- Situs web tidak bisa benar-benar mengunci perangkat. Pintasan seperti Ctrl+T dan Alt+Tab hanya bisa ditahan di Chrome/Edge desktop saat layar penuh. Di browser lain, siswa tetap bisa berpindah, tetapi alarm berbunyi dan kejadiannya dicatat.
- iPhone tidak mendukung layar penuh untuk halaman web. Perpindahan tab tetap terdeteksi.
- Kunci perangkat mengenali browser, bukan orangnya. Siswa tetap bisa memotret layar dengan ponsel lain.

**File:** `src/hooks/useAntiCheat.ts`, `src/hooks/useSatuTab.ts`, `src/lib/layarUjian.ts`, `src/lib/pelanggaranUjian.ts`, `src/components/PantauPelanggaran.tsx`, `server/lib/pelanggaranUjian.ts`, `server/lib/perangkatUjian.ts`

### FR-002.5: Hasil & Nilai
- **Siswa:** Nilai tampil langsung setelah mengumpulkan. Review jawaban dan kunci baru tampil setelah jadwal ujian ditutup dan tidak ada lagi siswa yang waktunya masih berjalan. Sebelum itu server tidak mengirim soal, jawaban siswa, maupun benar/salah per soal.
- **Guru:** Lihat daftar siswa, nilai, waktu pengerjaan, pelanggaran
- Export nilai ke Excel

**Files:** 
- `src/pages/dashboard/siswa/HasilUjian.tsx`
- `src/pages/dashboard/guru/DaftarUjian.tsx`

---

## 🗂️ File Struktur

```
Frontend:
├── src/pages/dashboard/guru/
│   ├── BuatUjian.tsx              ← Form buat ujian
│   ├── KelolaSoal.tsx             ← CRUD soal
│   └── DaftarUjian.tsx            ← List ujian + hasil
├── src/pages/exam/
│   └── TakeExam.tsx               ← Halaman kerjakan ujian
├── src/pages/dashboard/siswa/
│   ├── SiswaDashboard.tsx         ← List ujian tersedia
│   └── HasilUjian.tsx             ← Lihat hasil & nilai
└── src/hooks/
    ├── useAntiCheat.ts            ← Anti-cheat hook
    └── useExamTimer.ts            ← Timer countdown

Backend:
├── server/routes/guru.ts          ← CRUD ujian & soal
├── server/routes/siswa.ts         ← Start exam, submit, violation
└── prisma/schema.prisma
    ├── Ujian                      ← Data ujian
    ├── Soal                       ← Data soal
    ├── OpsiJawaban                ← Opsi untuk soal PG
    ├── SesiUjian                  ← Instance ujian per siswa
    ├── JawabanSiswa               ← Jawaban siswa (PG)
    ├── JawabanEssay               ← Jawaban essay
    └── Pelanggaran                ← Log anti-cheat violations
```

---

## 🔄 Flow Diagram

```
GURU:
1. Buat Ujian → Set config → Pilih kelas
2. Kelola Soal → Tambah/Import soal
3. Siswa kerjakan → Auto-generate SesiUjian
4. Lihat hasil → Export nilai

SISWA:
1. Login → Dashboard → Lihat ujian tersedia
2. Klik ujian → Pre-exam screen
3. Klik "Mulai Layar Penuh" → Fullscreen + Anti-cheat ON
4. Kerjakan soal → Auto-save → Submit (manual/auto)
5. Lihat hasil → Nilai + pembahasan
```

---

## 🧪 API Endpoints

### Guru:
- `POST /api/guru/ujian` → Buat ujian baru
- `GET /api/guru/ujian` → List ujian
- `GET /api/guru/ujian/:id` → Detail ujian
- `PATCH /api/guru/ujian/:id` → Update ujian
- `DELETE /api/guru/ujian/:id` → Hapus ujian
- `POST /api/guru/ujian/:id/soal` → Tambah soal
- `POST /api/guru/ujian/:id/import-soal` → Import Excel

### Siswa:
- `GET /api/siswa/ujian` → List ujian tersedia
- `GET /api/siswa/sesi/:sessionId` → Data sesi ujian
- `POST /api/siswa/sesi/:sessionId/jawab` → Save jawaban
- `POST /api/siswa/sesi/:sessionId/submit` → Submit ujian
- `POST /api/siswa/sesi/:sessionId/violation` → Log pelanggaran
- `GET /api/siswa/hasil/:sessionId` → Hasil ujian

---

## 🐛 Known Issues

### ISS-001: Anti-cheat tidak tercatat (FIXED 2026-06-06)
- **Problem:** Tab switch tidak tercatat di database, audio tidak bunyi
- **Root Cause:** 
  - Debounce 400ms terlalu lama (user balik sebelum trigger)
  - AudioContext blocked oleh browser autoplay policy
  - Missing console.log untuk debugging
- **Fix:** 
  - Tambahkan logging lengkap
  - Init AudioContext saat user click "Mulai Ujian"
  - Resume AudioContext jika suspended
  - Volume alarm dinaikkan 0.1 → 0.3
- **File Changed:** `src/hooks/useAntiCheat.ts`

### ISS-003: Pelanggaran tidak pernah tersimpan (FIXED 2026-12-26)
- **Root Cause:** endpoint membandingkan status dengan `BERLANGSUNG`, sedangkan nilai di database `SEDANG_BERLANGSUNG`, sehingga semua laporan diabaikan.
- **Fix:** status diperbaiki, hitungan dan penghentian ujian dipindah ke server.

### ISS-002: Hostinger firewall block create ujian (FIXED 2026-06-06)
- **Problem:** POST `/api/guru/ujian` return HTML challenge page
- **Root Cause:** Hostinger CDN/firewall menganggap request sebagai bot
- **Fix:**
  - Deteksi HTML response di `src/lib/api.ts`
  - Retry mechanism 3x dengan delay incremental (2s, 4s, 6s)
  - Toast notification untuk setiap retry
  - Timeout diperpanjang ke 30s
- **File Changed:** `src/lib/api.ts`, `src/pages/dashboard/guru/BuatUjian.tsx`

---

## 📝 Notes

- Timer disimpan di `useExamTimer` hook dengan auto-sync ke server setiap 10 detik
- Jawaban auto-save dengan debounce 500ms (prevent spam API)
- Nilai PG otomatis dihitung, Essay perlu penilaian manual guru
- Acak soal menggunakan seed dari sessionId (konsisten per siswa)

## Kirim Ulang Jawaban
- Soal yang jawabannya belum diterima server dicatat di `exam_tertunda_<sesiId>` (localStorage), jadi tetap terkirim setelah halaman dimuat ulang.
- Pengiriman lewat `POST /api/siswa/sesi/:id/jawab-batch`, satu per satu, supaya isi lama tidak menimpa isi baru.
- Gagal terkirim: diulang otomatis setiap 5 sampai 8 detik, dan dalam 2 detik setelah internet tersambung kembali. Jedanya acak supaya satu kelas tidak mengirim bersamaan.
- Jawaban yang dikosongkan siswa ikut dikirim, dan server menghapus jawaban lamanya.
- Pengulangan hanya berjalan selama halaman ujian terbuka.
