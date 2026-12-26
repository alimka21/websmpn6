-- Kode akses dashboard publik. Tabel terpisah supaya presensi tetap berjalan bila migrasi belum dijalankan.
-- Tanpa baris data, server memakai kode bawaan di server/lib/aksesDashboard.ts.
CREATE TABLE IF NOT EXISTS `AksesDashboard` (
  `id` INTEGER NOT NULL DEFAULT 1,
  `kode` VARCHAR(6) NOT NULL,
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
