-- =========================================================
--  SMASHGOO — DATABASE SCHEMA
--  Database : db_smashgoo
--  Engine   : MySQL 8.0 (kompatibel MariaDB 10.4+)
--  Charset  : utf8mb4
--
--  Cara import:
--    1. Buka phpMyAdmin / HeidiSQL
--    2. Import file ini, atau jalankan dari terminal:
--       mysql -u root -p < database.sql
--
--  File ini aman dijalankan berulang:
--    - CREATE ... IF NOT EXISTS tidak menghapus tabel
--    - INSERT IGNORE tidak menimpa data yang sudah ada
-- =========================================================

CREATE DATABASE IF NOT EXISTS `db_smashgoo`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `db_smashgoo`;

-- ---------------------------------------------------------
-- Tabel: courts
-- Menyimpan data lapangan/GOR. Nama kolom mengikuti objek
-- `courts` pada smashgoo.js (camelCase) agar api.php bisa
-- mengirim JSON tanpa konversi tambahan.
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS `courts` (
  `id`         BIGINT       NOT NULL,
  `gorName`    VARCHAR(150) NOT NULL,
  `location`   VARCHAR(255) NOT NULL,
  `phone`      VARCHAR(50)  NOT NULL,
  `name`       VARCHAR(100) NOT NULL,
  `type`       ENUM('Single','Double') NOT NULL,
  `price`      INT          NOT NULL,
  `facilities` TEXT         NULL,
  `img`        LONGTEXT     NULL,
  `owner`      VARCHAR(100) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_courts_owner` (`owner`),
  KEY `idx_courts_gor` (`gorName`)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------
-- Tabel: bookings
-- Menyimpan pemesanan. Status mengikuti badge di aplikasi:
-- 'Akan Datang', 'Selesai', 'Dibatalkan'.
-- `date` disimpan sebagai teks label Indonesia
-- (contoh: "Jumat, 11 Desember 2026") sesuai yang dikirim JS.
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS `bookings` (
  `id`       BIGINT       NOT NULL,
  `courtId`  BIGINT       NOT NULL,
  `user`     VARCHAR(100) NOT NULL,
  `gorName`  VARCHAR(150) NULL,
  `location` VARCHAR(255) NULL,
  `court`    VARCHAR(100) NULL,
  `date`     VARCHAR(100) NOT NULL,
  `time`     VARCHAR(20)  NOT NULL,
  `price`    INT          NOT NULL,
  `status`   ENUM('Akan Datang','Selesai','Dibatalkan') NOT NULL DEFAULT 'Akan Datang',
  PRIMARY KEY (`id`),
  KEY `idx_bookings_user` (`user`),
  KEY `idx_bookings_court` (`courtId`),
  KEY `idx_bookings_status` (`status`),
  KEY `idx_bookings_date` (`date`)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------
-- Tabel: user_profiles
-- Profil tambahan per pengguna. `username` berasal dari
-- bagian depan email saat login (contoh budi@mail.com -> budi).
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS `user_profiles` (
  `username` VARCHAR(100) NOT NULL,
  `email`    VARCHAR(150) NULL,
  `phone`    VARCHAR(50)  NULL,
  PRIMARY KEY (`username`)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------
-- Tabel: users
-- Akun login dengan pemisahan peran:
--   'user'  -> pemain, hanya bisa booking & melihat riwayat
--   'admin' -> pengelola, bisa menambah/hapus GOR & transaksi
-- Password disimpan sebagai hash (password_hash PHP).
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username`      VARCHAR(100) NOT NULL,
  `email`         VARCHAR(150) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role`          ENUM('user','admin') NOT NULL DEFAULT 'user',
  `created_at`    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_username` (`username`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role` (`role`)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------
-- Data awal: 3 lapangan default (sama dengan defaultCourts
-- pada smashgoo.js). INSERT IGNORE tidak menimpa data lama.
-- ---------------------------------------------------------
INSERT IGNORE INTO `courts`
  (`id`, `gorName`, `location`, `phone`, `name`, `type`, `price`, `facilities`, `img`, `owner`)
VALUES
  (1, 'GOR Cempaka Putih', 'Cempaka Putih, Jakarta Pusat', '081299998888', 'LAPANGAN A', 'Double', 75000, 'Full AC,Kantin,Free Wifi',  'lapangan 1.jpeg', 'Sistem'),
  (2, 'GOR Cempaka Putih', 'Cempaka Putih, Jakarta Pusat', '081299998888', 'LAPANGAN B', 'Double', 75000, 'Full AC,Kantin,Free Wifi',  'lapangan 2.jpeg', 'Sistem'),
  (3, 'GOR Cempaka Putih', 'Cempaka Putih, Jakarta Pusat', '081299998888', 'LAPANGAN C', 'Single', 55000, 'Full AC,Parkir Luas,Free Wifi', 'lapangan3.jpeg', 'Sistem');

-- ---------------------------------------------------------
-- Akun awal (password asli, ganti setelah dipakai):
--   Admin : admin@smashgoo.id / admin123   (role: admin)
--   User  : budi@email.com    / user123    (role: user)
-- ---------------------------------------------------------
INSERT IGNORE INTO `users`
  (`username`, `email`, `password_hash`, `role`)
VALUES
  ('admin', 'admin@smashgoo.id', '$2y$10$3cmvuzwkXGes8T.9s1fpaO.mzA.O/3aJ2ZW2BSncYgV/gRi90RGL6', 'admin'),
  ('budi',  'budi@email.com',    '$2y$10$VNQcOgojsBPV1B582QRgluknrXQERrYB9IFAhB2lhX6meXIDiG0Ni', 'user');
