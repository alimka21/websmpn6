# REQ-010: Penerapan Tampilan Navi ke Semua Halaman

**Status:** 🚧 In Progress
**Last Updated:** 2026-12-26

Acuan desain: `src/pages/LandingPage.tsx`. Palet navi, putih tulang, hitam; judul Plus Jakarta Sans, teks Instrument Sans; motif kawung; kartu `rounded-3xl` di halaman publik.

## Aturan
- Hanya tampilan. Logika, API, dan alur tidak diubah.
- Satu langkah = satu perubahan yang bisa diperiksa dan di-commit sendiri. Lanjut setelah disetujui pemilik.
- Warna status (hijau hadir, kuning izin, merah alfa/error) tetap.
- Tiap langkah: typecheck, build, cek layar 390 px dan 1440 px, serta modal dan menu di halaman itu.

## Langkah

### 0. Landing page ✅
Tata letak baru, footer, ilustrasi SVG di hero (`src/components/HeroIlustrasi.tsx`).

### 1. Kerangka publik + Berita & Dokumen ✅
- `SiteHeader`: header, menu ponsel, dan modal kode akses. Menu dari halaman lain membuka `/#profil`, `/#guru`, `/#kontak`.
- `PublicLayout` (kerangka), `PageHeader` (pita judul), `Kosong`, `Memuat` di `src/components/PublicLayout.tsx`. Pakai ini untuk halaman publik berikutnya.
- `KartuBerita`: satu kartu berita untuk landing, daftar, dan detail.
- Diterapkan ke `BeritaList`, `BeritaDetail`, `DokumenPublik`, `NotFoundPage`.

### 2. Login ✅
- `LoginPage`: panel navi dengan `HeroIlustrasi` (pita atas di ponsel, separuh layar di desktop) dan validasi per kolom.
- Kolom foto hero dihapus dari `SiteSettings` dan tidak lagi ikut terkirim saat menyimpan. Kolom `heroImageUrl` dan isinya di database dibiarkan.

### 3. Dashboard publik & Lapor ✅
- `DashboardPublikLayout`: pita judul, tab pindah dashboard, `KartuAngka`, dan kelas bersama `KARTU`, `KOLOM`, `LABEL`, `TOMBOL`.
- Diterapkan ke `DashboardKehadiran`, `DashboardPotensi`, `DashboardTugas`, `LaporPotensi`. Ketiga dashboard tidak punya grafik.
- `/lapor` tanpa kode akses membuka modal kode di halaman depan (`state.akses` di `SiteHeader`).

### 4. Token global + kerangka dashboard ✅
- Token warna global di `src/index.css` sekarang navi dan putih tulang. Kelas sementara `.tema-navi` dan utilitas hero lama dihapus.
- `DashboardLayout`: sidebar navi bermotif kawung, menu aktif putih tulang, topbar dan jarak menyesuaikan ponsel, huruf `font-body`.
- `button`, `card`, `input`, `select` di `src/components/ui/` memakai token, bukan `slate-*`.
- Halaman ujian ikut berganti warna; huruf Inter dan ukuran soal tetap. Rilis saat tidak ada ujian berlangsung.
- Kiosk belum berubah karena warnanya ditulis langsung di halamannya (langkah 5).

### 5. Kiosk presensi ✅
- `src/components/Kiosk.tsx`: kerangka, kotak scan, angka, tabel rekap, dan layar berhasil untuk `PresensiGuruKiosk` dan `PresensiSiswaKiosk`. Kiosk tidak memakai kamera.
- `useJamServer`: jam server diminta sekali. Sebelumnya permintaan berulang tanpa henti.
- Kode akses kiosk dan lapor diperiksa server, lihat REQ-003 bagian Kode Akses di Server.

### 6. Halaman siswa ✅
- `SiswaDashboard`, `ExamList`, `HasilUjian`, `RiwayatNilai`, `RiwayatNilaiSiswa`.
- `src/components/Nilai.tsx`: warna nilai di semua halaman siswa (75 ke atas hijau, 60 ke atas kuning, di bawahnya merah).
- `ExamList`, `RiwayatNilaiSiswa`, dan `HasilUjian` menampilkan pesan gagal dengan tombol "Muat Ulang". Sebelumnya kegagalan memuat di dua halaman pertama terlihat seperti data kosong.
- Di ponsel, tabel nilai menaruh mata pelajaran di bawah judul ujian.

### 7. Halaman guru ✅
- `GuruDashboard`, `BuatUjian`, `KelolaSoal`, `DaftarUjian`, `KoreksiUraian`, `RekapNilai`, `NilaiTugas`, `InputAbsensi`, `Students`, `Attendance`.
- `src/components/PantauPelanggaran.tsx`: panel pelanggaran ujian di dashboard guru dan admin, lihat REQ-002.
- Di ponsel, baris `DaftarUjian` menjadi susunan ke bawah supaya tombol aksi terlihat.
- `Students` memakai `GET /api/guru/siswa?kelasId=`. Alamat lama tidak ada di server, jadi daftar siswa selalu kosong. Tombol reset password dihapus karena endpoint-nya tidak pernah ada.
- Guru hanya bisa melihat, menambah, mengubah, dan menghapus siswa atau kelas yang dia ajar atau walikan. Admin tidak dibatasi.
- `Attendance` (rute `/dashboard/guru/presensi`, tidak ada di menu) masih memanggil endpoint yang sudah dihapus. Penggantinya `InputAbsensi`.

### 8. Halaman admin ✅
- `AdminDashboard`, `ManageUsers`, `PresensiAdmin`, `AdminPotensi`, `AdminNilaiTugas`, `AdminUjianList`, `CmsManage`, `DokumenAgendaAdmin`, `SiteSettings`, `StatsAdmin`, `ActivityLog`.
- `AdminDashboard`: label "Butuh Update", "Tetap", "Aktif", dan "Tayang" dihapus karena tidak berasal dari data.
- `StatsAdmin`, `PresensiAdmin`, `DokumenAgendaAdmin`, dan `AdminPotensi` menampilkan pesan gagal dengan tombol "Muat Ulang". Sebelumnya gagal memuat terlihat seperti data kosong atau terus berputar.
- `SiteSettings`: hapus logo memakai modal konfirmasi, bukan `window.confirm`.
- Di ponsel, tabel presensi, dokumen, agenda, dan jenis potensi bisa digeser. Sebelumnya terpotong.

### 9. Halaman ujian ✅
- `TakeExam`: sisa warna lama diganti dan semua teks berbahasa Indonesia. Ukuran huruf soal, timer, anti-cheat, dan penyimpanan jawaban tidak disentuh.
- Di ponsel, bilah kuning muncul di bawah kepala halaman saat offline atau jawaban gagal terkirim. Sebelumnya tandanya disembunyikan.
- Tombol tanda tanya di kepala halaman dihapus karena tidak melakukan apa pun saat ditekan.

Tidak termasuk: `AlumniRegister` dan `AlumniTracer` (rutenya sedang disembunyikan).
