-- Perangkat yang sedang memegang satu sesi ujian. Satu sesi hanya boleh dikerjakan dari satu perangkat.
-- Tanpa tabel ini ujian tetap berjalan, tetapi penguncian perangkat tidak aktif.
CREATE TABLE IF NOT EXISTS `PerangkatUjian` (
  `sesiId` VARCHAR(191) NOT NULL,
  `perangkat` VARCHAR(36) NOT NULL,
  `dibuatAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`sesiId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
