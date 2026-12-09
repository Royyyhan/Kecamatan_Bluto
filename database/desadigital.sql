-- ============================================================================
-- DESADIGITAL - SISTEM INFORMASI DAN PELAYANAN DESA
-- Database Schema & Initial Seed Data (MySQL 8.0+ / InnoDB / utf8mb4)
-- Catatan: Data contoh statistik, keuangan, berita, dan produk UMKM diberi
-- penanda "(Data Simulasi)" agar tidak dianggap sebagai data resmi desa.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `desadigital`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `desadigital`;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 1. Tabel users (Warga & Aparat/Admin Desa)
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `log_audit`;
DROP TABLE IF EXISTS `notifikasi`;
DROP TABLE IF EXISTS `galeri_desa`;
DROP TABLE IF EXISTS `keuangan_desa`;
DROP TABLE IF EXISTS `statistik_demografi`;
DROP TABLE IF EXISTS `postingan`;
DROP TABLE IF EXISTS `produk`;
DROP TABLE IF EXISTS `kategori_produk`;
DROP TABLE IF EXISTS `pengaduan`;
DROP TABLE IF EXISTS `laporan_darurat`;
DROP TABLE IF EXISTS `file_unggahan`;
DROP TABLE IF EXISTS `dokumen_pengajuan_surat`;
DROP TABLE IF EXISTS `pengajuan_surat`;
DROP TABLE IF EXISTS `jenis_layanan`;
DROP TABLE IF EXISTS `profil_desa`;
DROP TABLE IF EXISTS `pengguna`;

CREATE TABLE `pengguna` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nik` CHAR(16) NOT NULL,
  `nama` VARCHAR(120) NOT NULL,
  `no_hp` VARCHAR(20) NOT NULL,
  `kata_sandi_hash` VARCHAR(255) NOT NULL,
  `peran` ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  `alamat` TEXT NOT NULL,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  `foto_profil` VARCHAR(255) NULL,
  `dibuat_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `diperbarui_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_nik` (`nik`),
  KEY `idx_users_role` (`peran`),
  KEY `idx_users_status` (`status`),
  KEY `idx_users_nama` (`nama`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Tabel village_profile (Profil & Identitas Desa)
-- ----------------------------------------------------------------------------
CREATE TABLE `profil_desa` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nama_desa` VARCHAR(120) NOT NULL,
  `kecamatan` VARCHAR(120) NULL,
  `kabupaten` VARCHAR(120) NULL,
  `provinsi` VARCHAR(120) NULL,
  `kode_pos` VARCHAR(10) NULL,
  `tagline` VARCHAR(255) NULL,
  `deskripsi` TEXT NULL,
  `sejarah` TEXT NULL,
  `visi` TEXT NULL,
  `misi` TEXT NULL,
  `kondisi_geografis` TEXT NULL,
  `sambutan_kepala_desa` TEXT NULL,
  `nama_kepala_desa` VARCHAR(120) NULL,
  `perangkat_desa` JSON NULL,
  `alamat` TEXT NULL,
  `telepon` VARCHAR(30) NULL,
  `email` VARCHAR(120) NULL,
  `jam_pelayanan` VARCHAR(150) NULL,
  `logo` VARCHAR(255) NULL,
  `banner` VARCHAR(255) NULL,
  `dibuat_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `diperbarui_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Tabel service_types (Jenis Layanan E-Surat berdasarkan SOP)
-- ----------------------------------------------------------------------------
CREATE TABLE `jenis_layanan` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `kode_layanan` VARCHAR(50) NOT NULL,
  `nama_layanan` VARCHAR(150) NOT NULL,
  `kategori` ENUM('Surat Keterangan', 'Surat Permohonan', 'Surat Pernikahan') NOT NULL,
  `deskripsi` TEXT NULL,
  `persyaratan` JSON NOT NULL,
  `skema_formulir` JSON NOT NULL,
  `estimasi_waktu` VARCHAR(60) NOT NULL DEFAULT '1-3 Hari Kerja',
  `aktif` TINYINT(1) NOT NULL DEFAULT 1,
  `dibuat_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `diperbarui_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_service_types_kode` (`kode_layanan`),
  KEY `idx_service_types_kategori` (`kategori`),
  KEY `idx_service_types_active` (`aktif`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Tabel surat_applications (Pengajuan E-Surat Warga)
-- ----------------------------------------------------------------------------
CREATE TABLE `pengajuan_surat` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nomor_pengajuan` VARCHAR(40) NOT NULL,
  `id_pengguna` BIGINT UNSIGNED NOT NULL,
  `id_jenis_layanan` INT UNSIGNED NOT NULL,
  `data_formulir` JSON NOT NULL,
  `daftar_lampiran` TEXT NULL,
  `status` ENUM('Diajukan', 'Sedang Ditinjau', 'Perlu Perbaikan', 'Disetujui', 'Ditolak', 'Selesai') NOT NULL DEFAULT 'Diajukan',
  `urgensi` VARCHAR(30) NOT NULL DEFAULT 'Tidak mendesak',
  `catatan_admin` TEXT NULL,
  `diproses_oleh` BIGINT UNSIGNED NULL,
  `daftar_dokumen` TEXT NULL,
  `diajukan_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `diperbarui_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_surat_nomor` (`nomor_pengajuan`),
  KEY `idx_surat_user` (`id_pengguna`),
  KEY `idx_surat_service` (`id_jenis_layanan`),
  KEY `idx_surat_status` (`status`),
  KEY `idx_surat_processed_by` (`diproses_oleh`),
  CONSTRAINT `fk_surat_user` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_surat_service_type` FOREIGN KEY (`id_jenis_layanan`) REFERENCES `jenis_layanan` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_surat_processed_by` FOREIGN KEY (`diproses_oleh`) REFERENCES `pengguna` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `dokumen_pengajuan_surat` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_pengajuan` BIGINT UNSIGNED NOT NULL,
  `nama_asli` VARCHAR(255) NOT NULL,
  `tipe_mime` VARCHAR(120) NOT NULL DEFAULT 'application/pdf',
  `ukuran_file` BIGINT UNSIGNED NOT NULL,
  `data_file` LONGBLOB NOT NULL,
  `adalah_draf` TINYINT(1) NOT NULL DEFAULT 0,
  `dibuat_oleh` BIGINT UNSIGNED NULL,
  `dibuat_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_surat_document_application` (`id_pengajuan`),
  CONSTRAINT `fk_surat_document_application` FOREIGN KEY (`id_pengajuan`)
    REFERENCES `pengajuan_surat` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `file_unggahan` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `kunci_penyimpanan` VARCHAR(255) NOT NULL,
  `visibilitas` ENUM('publik', 'privat') NOT NULL DEFAULT 'publik',
  `folder` VARCHAR(60) NOT NULL,
  `nama_asli` VARCHAR(255) NOT NULL,
  `tipe_mime` VARCHAR(120) NOT NULL,
  `ukuran_file` BIGINT UNSIGNED NOT NULL,
  `data_file` LONGBLOB NOT NULL,
  `dibuat_oleh` BIGINT UNSIGNED NULL,
  `dibuat_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_uploaded_files_storage_key` (`kunci_penyimpanan`),
  KEY `idx_uploaded_files_visibility_folder` (`visibilitas`, `folder`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Tabel emergency_reports (Laporan Kejadian Darurat)
-- ----------------------------------------------------------------------------
CREATE TABLE `laporan_darurat` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_pengguna` BIGINT UNSIGNED NOT NULL,
  `jenis_kejadian` VARCHAR(100) NOT NULL DEFAULT 'Keamanan & Ketertiban',
  `judul` VARCHAR(150) NOT NULL,
  `lokasi` VARCHAR(255) NOT NULL,
  `deskripsi` TEXT NOT NULL,
  `foto` VARCHAR(255) NULL,
  `status` ENUM('Baru', 'Diproses', 'Selesai') NOT NULL DEFAULT 'Baru',
  `catatan_admin` TEXT NULL,
  `diproses_oleh` BIGINT UNSIGNED NULL,
  `dibuat_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `diperbarui_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_emergency_user` (`id_pengguna`),
  KEY `idx_emergency_status` (`status`),
  KEY `idx_emergency_processed_by` (`diproses_oleh`),
  CONSTRAINT `fk_emergency_user` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_emergency_processed_by` FOREIGN KEY (`diproses_oleh`) REFERENCES `pengguna` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Tabel complaints (Layanan E-Complain / Pengaduan Masyarakat)
-- ----------------------------------------------------------------------------
CREATE TABLE `pengaduan` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_pengguna` BIGINT UNSIGNED NOT NULL,
  `judul` VARCHAR(150) NOT NULL,
  `keterangan` TEXT NOT NULL,
  `status` ENUM('Baru', 'Sedang Diproses', 'Selesai', 'Ditolak') NOT NULL DEFAULT 'Baru',
  `tanggapan_admin` TEXT NULL,
  `diproses_oleh` BIGINT UNSIGNED NULL,
  `dibuat_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `diperbarui_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_complaints_user` (`id_pengguna`),
  KEY `idx_complaints_status` (`status`),
  KEY `idx_complaints_processed_by` (`diproses_oleh`),
  CONSTRAINT `fk_complaints_user` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_complaints_processed_by` FOREIGN KEY (`diproses_oleh`) REFERENCES `pengguna` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. Tabel product_categories (Kategori Market UMKM sesuai SOP)
-- ----------------------------------------------------------------------------
CREATE TABLE `kategori_produk` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nama_kategori` VARCHAR(80) NOT NULL,
  `slug` VARCHAR(80) NOT NULL,
  `deskripsi` TEXT NULL,
  `dibuat_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `diperbarui_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_product_categories_nama` (`nama_kategori`),
  UNIQUE KEY `uq_product_categories_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. Tabel products (Produk Market UMKM Desa)
-- ----------------------------------------------------------------------------
CREATE TABLE `produk` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_kategori` INT UNSIGNED NOT NULL,
  `dibuat_oleh` BIGINT UNSIGNED NOT NULL,
  `nama_produk` VARCHAR(150) NOT NULL,
  `deskripsi` TEXT NOT NULL,
  `harga` DECIMAL(12, 2) NOT NULL,
  `kontak_penjual` VARCHAR(30) NULL,
  `foto` VARCHAR(255) NULL,
  `status` ENUM('pending', 'published', 'rejected', 'archived') NOT NULL DEFAULT 'published',
  `catatan_admin` TEXT NULL,
  `dibuat_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `diperbarui_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_products_category` (`id_kategori`),
  KEY `idx_products_created_by` (`dibuat_oleh`),
  KEY `idx_products_status` (`status`),
  CONSTRAINT `fk_products_category` FOREIGN KEY (`id_kategori`) REFERENCES `kategori_produk` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_products_user` FOREIGN KEY (`dibuat_oleh`) REFERENCES `pengguna` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. Tabel posts (Berita, Edukasi, dan Pengumuman Desa)
-- ----------------------------------------------------------------------------
CREATE TABLE `postingan` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_penulis` BIGINT UNSIGNED NULL,
  `kategori` ENUM('berita', 'edukasi', 'pengumuman') NOT NULL DEFAULT 'berita',
  `sub_kategori` VARCHAR(80) NULL,
  `judul` VARCHAR(200) NOT NULL,
  `slug` VARCHAR(220) NOT NULL,
  `ringkasan` TEXT NOT NULL,
  `konten` LONGTEXT NOT NULL,
  `gambar` VARCHAR(255) NULL,
  `tautan_video` VARCHAR(255) NULL,
  `status` ENUM('draft', 'published') NOT NULL DEFAULT 'draft',
  `diterbitkan_pada` DATETIME NULL,
  `dibuat_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `diperbarui_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_posts_slug` (`slug`),
  KEY `idx_posts_author` (`id_penulis`),
  KEY `idx_posts_kategori` (`kategori`),
  KEY `idx_posts_status` (`status`),
  KEY `idx_posts_published_at` (`diterbitkan_pada`),
  CONSTRAINT `fk_posts_author` FOREIGN KEY (`id_penulis`) REFERENCES `pengguna` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 10. Tabel demographic_statistics (Statistik Demografi Agregat)
-- ----------------------------------------------------------------------------
CREATE TABLE `statistik_demografi` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `kategori` VARCHAR(80) NOT NULL,
  `nama_indikator` VARCHAR(150) NOT NULL,
  `nilai` DECIMAL(14, 2) NOT NULL,
  `satuan` VARCHAR(40) NOT NULL DEFAULT 'Jiwa',
  `tahun` SMALLINT UNSIGNED NOT NULL,
  `keterangan` VARCHAR(255) NULL,
  `adalah_demo` TINYINT(1) NOT NULL DEFAULT 0,
  `dibuat_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `diperbarui_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_demografi_kategori` (`kategori`),
  KEY `idx_demografi_tahun` (`tahun`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 11. Tabel village_finances (Transparansi APBDesa & Realisasi)
-- ----------------------------------------------------------------------------
CREATE TABLE `keuangan_desa` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tahun_anggaran` SMALLINT UNSIGNED NOT NULL,
  `jenis_anggaran` ENUM('pendapatan', 'belanja', 'pembiayaan') NOT NULL,
  `kategori` VARCHAR(120) NOT NULL,
  `deskripsi` VARCHAR(255) NOT NULL,
  `jumlah_anggaran` DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  `jumlah_realisasi` DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  `status_publikasi` ENUM('draft', 'published') NOT NULL DEFAULT 'published',
  `adalah_demo` TINYINT(1) NOT NULL DEFAULT 0,
  `dibuat_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `diperbarui_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_finances_tahun` (`tahun_anggaran`),
  KEY `idx_finances_jenis` (`jenis_anggaran`),
  KEY `idx_finances_status` (`status_publikasi`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 12. Tabel gallery_items (Galeri Dokumentasi Desa)
-- ----------------------------------------------------------------------------
CREATE TABLE `galeri_desa` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `judul` VARCHAR(150) NOT NULL,
  `kategori` VARCHAR(80) NOT NULL DEFAULT 'Kegiatan Desa',
  `gambar` VARCHAR(255) NOT NULL,
  `deskripsi` TEXT NULL,
  `tanggal` DATE NULL,
  `status` ENUM('draft', 'published') NOT NULL DEFAULT 'published',
  `dibuat_oleh` BIGINT UNSIGNED NULL,
  `dibuat_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `diperbarui_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_gallery_status` (`status`),
  CONSTRAINT `fk_gallery_user` FOREIGN KEY (`dibuat_oleh`) REFERENCES `pengguna` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 13. Tabel audit_logs (Jejak Aktivitas Admin / Sistem)
-- ----------------------------------------------------------------------------
CREATE TABLE `log_audit` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_pengguna` BIGINT UNSIGNED NULL,
  `aktivitas` VARCHAR(100) NOT NULL,
  `tabel_terkait` VARCHAR(80) NOT NULL,
  `id_rekaman` BIGINT UNSIGNED NULL,
  `deskripsi` TEXT NOT NULL,
  `dibuat_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_user` (`id_pengguna`),
  KEY `idx_audit_tabel` (`tabel_terkait`),
  KEY `idx_audit_created_at` (`dibuat_pada`),
  CONSTRAINT `fk_audit_user` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 14. Tabel notifications (Notifikasi per akun)
-- ----------------------------------------------------------------------------
CREATE TABLE `notifikasi` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_pengguna` BIGINT UNSIGNED NOT NULL,
  `tipe` VARCHAR(40) NOT NULL,
  `judul` VARCHAR(150) NOT NULL,
  `pesan` VARCHAR(500) NOT NULL,
  `tautan` VARCHAR(255) NOT NULL,
  `tipe_entitas` VARCHAR(40) NULL,
  `id_entitas` BIGINT UNSIGNED NULL,
  `dibaca_pada` TIMESTAMP NULL DEFAULT NULL,
  `dibuat_pada` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notifications_user_read_created` (`id_pengguna`, `dibaca_pada`, `dibuat_pada`),
  CONSTRAINT `fk_notifications_user` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- INITIAL SEED DATA
-- ============================================================================

-- A. Profil Desa Awal (Placeholder Umum DesaDigital)
INSERT INTO `profil_desa` (
  `nama_desa`, `kecamatan`, `kabupaten`, `provinsi`, `kode_pos`,
  `tagline`, `deskripsi`, `sejarah`, `visi`, `misi`, `kondisi_geografis`,
  `sambutan_kepala_desa`, `nama_kepala_desa`, `perangkat_desa`,
  `alamat`, `telepon`, `email`, `jam_pelayanan`, `logo`, `banner`
) VALUES (
  'Desa Digital Nusantara (Contoh)',
  'Kecamatan Contoh',
  'Kabupaten Contoh',
  'Provinsi Contoh',
  '50000',
  'Transparan, Cepat, dan Melayani Masyarakat Secara Digital',
  'Portal resmi DesaDigital sebagai Sistem Informasi Desa yang memadukan keterbukaan informasi publik, layanan administrasi kependudukan online, pengaduan masyarakat, tanggap darurat, dan pemberdayaan ekonomi UMKM desa.',
  'Halaman ini menampilkan ringkasan sejarah desa. Data resmi sejarah DesaDigital dapat diperbarui langsung oleh perangkat desa melalui menu Pengaturan Profil Desa pada dashboard admin.',
  'Terwujudnya tata kelola pemerintahan desa yang transparan, akuntabel, partisipatif, dan berbasis layanan digital demi kesejahteraan seluruh warga desa.',
  '1. Menyediakan pelayanan administrasi surat-menyurat desa yang cepat, mudah, dan terpantau.\n2. Meningkatkan keterbukaan informasi publik termasuk APBDes dan data demografi desa.\n3. Memfasilitasi aspirasi, pengaduan, dan respon darurat warga secara terstruktur.\n4. Mendorong pertumbuhan UMKM lokal melalui etalase Market DesaDigital.',
  'Luas wilayah, batas administratif (Utara, Selatan, Timur, Barat), kondisi topografi, serta pembagian dusun/RW/RT dapat dikelola dan disesuaikan oleh admin desa sesuai data monografi resmi desa.',
  'Selamat datang di Portal Resmi DesaDigital. Platform ini kami hadirkan agar warga dapat mengakses informasi desa, memantau realisasi APBDes, serta mengajukan pelayanan surat, pengaduan, maupun laporan darurat langsung dari rumah dengan mudah dan transparan.',
  'Kepala Desa (Placeholder)',
  JSON_ARRAY(
    JSON_OBJECT('nama', 'Kepala Desa (Contoh)', 'jabatan', 'Kepala Desa', 'nip', '-'),
    JSON_OBJECT('nama', 'Sekretaris Desa (Contoh)', 'jabatan', 'Sekretaris Desa', 'nip', '-'),
    JSON_OBJECT('nama', 'Kaur Keuangan (Contoh)', 'jabatan', 'Kepala Urusan Keuangan', 'nip', '-'),
    JSON_OBJECT('nama', 'Kaur Tata Usaha & Umum (Contoh)', 'jabatan', 'Kepala Urusan Umum', 'nip', '-'),
    JSON_OBJECT('nama', 'Kasi Pemerintahan (Contoh)', 'jabatan', 'Kepala Seksi Pemerintahan', 'nip', '-'),
    JSON_OBJECT('nama', 'Kasi Pelayanan (Contoh)', 'jabatan', 'Kepala Seksi Pelayanan', 'nip', '-')
  ),
  'Jl. Balai Desa Digital No. 1, Pusat Pemerintahan Desa (Placeholder)',
  '(0281) 000-1234',
  'pelayanan@desadigital.desa.id',
  'Senin - Jumat, 08.00 - 15.00 WIB',
  '/uploads/public/logo-desadigital.svg',
  '/uploads/public/banner-desa.svg'
);

-- B. Kategori Produk Market UMKM (Sesuai SOP: Buku, Dapur, Elektronik, Fashion)
INSERT INTO `kategori_produk` (`nama_kategori`, `slug`, `deskripsi`) VALUES
  ('Buku', 'buku', 'Buku bacaan, perlengkapan tulis, dan produk literasi warga desa.'),
  ('Dapur', 'dapur', 'Kuliner lokal, bumbu dapur, bahan pangan, dan peralatan dapur UMKM desa.'),
  ('Elektronik', 'elektronik', 'Perangkat elektronik, aksesoris gadget, dan perlengkapan kantor.'),
  ('Fashion', 'fashion', 'Pakaian, kerajinan kain, aksesoris, dan produk sandang buatan warga.');

-- C. Daftar Jenis Layanan E-Surat Berdasarkan SOP (11 Keterangan + 4 Permohonan + 1 Pernikahan)
INSERT INTO `jenis_layanan` (`kode_layanan`, `nama_layanan`, `kategori`, `deskripsi`, `persyaratan`, `skema_formulir`, `estimasi_waktu`, `aktif`) VALUES
  ('SK-TIDAK-MAMPU', 'Surat Keterangan Tidak Mampu', 'Surat Keterangan',
   'Surat keterangan kondisi ekonomi keluarga tidak mampu untuk keperluan pendidikan, kesehatan, atau bantuan sosial.',
   JSON_ARRAY('KTP Pemohon (NIK 16 digit)', 'Kartu Keluarga (KK)', 'Surat Pengantar RT/RW (bila diperlukan)', 'Keterangan tujuan penggunaan surat'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'no_kk', 'label', 'Nomor Kartu Keluarga (KK)', 'type', 'text', 'required', true, 'placeholder', '16 digit nomor KK'),
     JSON_OBJECT('name', 'pekerjaan', 'label', 'Pekerjaan Saat Ini', 'type', 'text', 'required', true, 'placeholder', 'Contoh: Buruh Harian / Petani'),
     JSON_OBJECT('name', 'penghasilan_per_bulan', 'label', 'Perkiraan Penghasilan per Bulan', 'type', 'text', 'required', true, 'placeholder', 'Contoh: Rp 800.000'),
     JSON_OBJECT('name', 'jumlah_tanggungan', 'label', 'Jumlah Tanggungan Keluarga', 'type', 'number', 'required', true, 'placeholder', 'Contoh: 3'),
     JSON_OBJECT('name', 'keperluan', 'label', 'Keperluan Pengajuan', 'type', 'textarea', 'required', true, 'placeholder', 'Jelaskan tujuan pengajuan SKTM')
   ), '1-2 Hari Kerja', 1),

  ('SK-KELAKUAN-BAIK', 'Surat Keterangan Kelakuan Baik', 'Surat Keterangan',
   'Surat pengantar keterangan berkelakuan baik dari pemerintah desa untuk keperluan melamar pekerjaan atau administrasi.',
   JSON_ARRAY('KTP Pemohon', 'Kartu Keluarga (KK)', 'Keterangan keperluan surat'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'tempat_lahir', 'label', 'Tempat Lahir', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'tanggal_lahir', 'label', 'Tanggal Lahir', 'type', 'date', 'required', true),
     JSON_OBJECT('name', 'pekerjaan', 'label', 'Pekerjaan', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'keperluan', 'label', 'Keperluan Surat', 'type', 'textarea', 'required', true, 'placeholder', 'Contoh: Persyaratan melamar kerja / pengantar SKCK')
   ), '1-2 Hari Kerja', 1),

  ('SK-DOMISILI-PERORANGAN', 'Surat Keterangan Domisili Perorangan', 'Surat Keterangan',
   'Surat keterangan tempat tinggal resmi perorangan di wilayah desa.',
   JSON_ARRAY('KTP Pemohon', 'Kartu Keluarga (KK)', 'Alamat domisili lengkap'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'alamat_domisili', 'label', 'Alamat Domisili Saat Ini', 'type', 'textarea', 'required', true),
     JSON_OBJECT('name', 'lama_tinggal', 'label', 'Lama Menetap', 'type', 'text', 'required', true, 'placeholder', 'Contoh: 5 Tahun'),
     JSON_OBJECT('name', 'keperluan', 'label', 'Keperluan', 'type', 'textarea', 'required', true)
   ), '1 Hari Kerja', 1),

  ('SK-DOMISILI-INSTANSI', 'Surat Keterangan Domisili Instansi', 'Surat Keterangan',
   'Surat keterangan domisili bagi lembaga, organisasi, yayasan, atau instansi yang beroperasi di wilayah desa.',
   JSON_ARRAY('KTP Penanggung Jawab', 'Akta/SK Pendirian Lembaga (bila ada)', 'Alamat lengkap lokasi instansi'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'nama_instansi', 'label', 'Nama Instansi / Lembaga', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'jenis_instansi', 'label', 'Bidang / Jenis Lembaga', 'type', 'text', 'required', true, 'placeholder', 'Contoh: Pendidikan / Yayasan / Koperasi'),
     JSON_OBJECT('name', 'alamat_instansi', 'label', 'Alamat Lengkap Instansi', 'type', 'textarea', 'required', true),
     JSON_OBJECT('name', 'penanggung_jawab', 'label', 'Nama Penanggung Jawab', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'keperluan', 'label', 'Keperluan', 'type', 'textarea', 'required', true)
   ), '1-3 Hari Kerja', 1),

  ('SK-IZIN-USAHA', 'Surat Keterangan Izin Usaha', 'Surat Keterangan',
   'Surat keterangan usaha mikro/kecil dari pemerintah desa untuk keperluan perizinan atau perbankan.',
   JSON_ARRAY('KTP Pemilik Usaha', 'Kartu Keluarga (KK)', 'Nama, jenis, dan alamat usaha'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'nama_usaha', 'label', 'Nama Usaha', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'jenis_usaha', 'label', 'Jenis / Bidang Usaha', 'type', 'text', 'required', true, 'placeholder', 'Contoh: Warung Sembako / Kerajinan'),
     JSON_OBJECT('name', 'alamat_usaha', 'label', 'Alamat Lokasi Usaha', 'type', 'textarea', 'required', true),
     JSON_OBJECT('name', 'tahun_berdiri', 'label', 'Tahun Mulai Usaha', 'type', 'text', 'required', true, 'placeholder', 'Contoh: 2022'),
     JSON_OBJECT('name', 'keperluan', 'label', 'Keperluan', 'type', 'textarea', 'required', true)
   ), '1-2 Hari Kerja', 1),

  ('SK-KEHILANGAN', 'Surat Keterangan Kehilangan', 'Surat Keterangan',
   'Surat pengantar keterangan kehilangan dokumen atau barang penting dari desa sebelum melapor ke kepolisian.',
   JSON_ARRAY('KTP Pemohon', 'Rincian barang/dokumen yang hilang', 'Kronologi & perkiraan lokasi kehilangan'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'barang_hilang', 'label', 'Dokumen / Barang yang Hilang', 'type', 'text', 'required', true, 'placeholder', 'Contoh: KTP / SIM / Buku Tabungan'),
     JSON_OBJECT('name', 'tanggal_kejadian', 'label', 'Perkiraan Tanggal Kehilangan', 'type', 'date', 'required', true),
     JSON_OBJECT('name', 'lokasi_kehilangan', 'label', 'Perkiraan Lokasi Kehilangan', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'kronologi', 'label', 'Kronologi Singkat', 'type', 'textarea', 'required', true)
   ), '1 Hari Kerja', 1),

  ('SK-KERJA-LUAR-DAERAH', 'Surat Keterangan Kerja di Luar Daerah', 'Surat Keterangan',
   'Surat keterangan bagi warga desa yang bekerja di luar wilayah kabupaten/provinsi.',
   JSON_ARRAY('KTP Pemohon', 'Kartu Keluarga (KK)', 'Nama perusahaan/tujuan daerah kerja'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'daerah_tujuan', 'label', 'Kota / Daerah Tujuan Kerja', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'nama_perusahaan', 'label', 'Nama Instansi / Tempat Kerja', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'posisi_pekerjaan', 'label', 'Bidang / Posisi Pekerjaan', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'lama_kontrak', 'label', 'Perkiraan Lama Bekerja', 'type', 'text', 'required', false)
   ), '1-2 Hari Kerja', 1),

  ('SK-BEDA-IDENTITAS', 'Surat Keterangan Beda Identitas', 'Surat Keterangan',
   'Surat keterangan untuk menjelaskan perbedaan penulisan data pada dua dokumen resmi milik warga yang sama.',
   JSON_ARRAY('KTP Pemohon', 'Dua dokumen yang memiliki perbedaan data', 'Penjelasan rincian perbedaan data'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'dokumen_1', 'label', 'Nama Dokumen Pertama & Data Tercantum', 'type', 'text', 'required', true, 'placeholder', 'Contoh: KTP - tertulis Ahmad Fauzi'),
     JSON_OBJECT('name', 'dokumen_2', 'label', 'Nama Dokumen Kedua & Data Tercantum', 'type', 'text', 'required', true, 'placeholder', 'Contoh: Ijazah - tertulis Achmad Fauzi'),
     JSON_OBJECT('name', 'keperluan', 'label', 'Keperluan Penggunaan Surat', 'type', 'textarea', 'required', true)
   ), '1-3 Hari Kerja', 1),

  ('SK-KEMATIAN', 'Surat Keterangan Kematian', 'Surat Keterangan',
   'Surat keterangan kematian warga desa untuk pengurusan akta kematian dan administrasi kependudukan.',
   JSON_ARRAY('KTP Pelapor', 'KTP/KK Almarhum/Almarhumah', 'Informasi waktu, tempat, dan sebab kematian'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'nama_almarhum', 'label', 'Nama Lengkap Almarhum/Almarhumah', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'nik_almarhum', 'label', 'NIK Almarhum/Almarhumah', 'type', 'text', 'required', true, 'placeholder', '16 digit NIK'),
     JSON_OBJECT('name', 'tanggal_meninggal', 'label', 'Tanggal Meninggal Dunia', 'type', 'date', 'required', true),
     JSON_OBJECT('name', 'tempat_meninggal', 'label', 'Tempat Meninggal', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'hubungan_pelapor', 'label', 'Hubungan Pelapor dengan Almarhum', 'type', 'text', 'required', true, 'placeholder', 'Contoh: Anak / Pasangan / Saudara')
   ), '1 Hari Kerja', 1),

  ('SK-KELAHIRAN', 'Surat Keterangan Kelahiran', 'Surat Keterangan',
   'Surat keterangan kelahiran bayi di wilayah desa untuk pengurusan akta kelahiran dan pembaruan KK.',
   JSON_ARRAY('KTP Orang Tua', 'Kartu Keluarga (KK)', 'Surat keterangan lahir dari bidan/rumah sakit'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'nama_bayi', 'label', 'Nama Lengkap Bayi', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'jenis_kelamin', 'label', 'Jenis Kelamin', 'type', 'select', 'required', true, 'options', JSON_ARRAY('Laki-laki', 'Perempuan')),
     JSON_OBJECT('name', 'tempat_lahir', 'label', 'Tempat Lahir', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'tanggal_lahir', 'label', 'Tanggal Lahir', 'type', 'date', 'required', true),
     JSON_OBJECT('name', 'nama_ayah', 'label', 'Nama Lengkap Ayah', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'nama_ibu', 'label', 'Nama Lengkap Ibu', 'type', 'text', 'required', true)
   ), '1 Hari Kerja', 1),

  ('SK-PINDAH-KELUAR', 'Surat Keterangan Pindah Keluar', 'Surat Keterangan',
   'Surat pengantar pindah domisili keluar dari wilayah desa menuju alamat tujuan baru.',
   JSON_ARRAY('KTP Pemohon', 'Kartu Keluarga (KK)', 'Alamat lengkap tujuan pindah'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'alamat_tujuan', 'label', 'Alamat Lengkap Tujuan Pindah', 'type', 'textarea', 'required', true),
     JSON_OBJECT('name', 'alasan_pindah', 'label', 'Alasan Pindah', 'type', 'text', 'required', true, 'placeholder', 'Contoh: Pekerjaan / Ikut Keluarga / Pendidikan'),
     JSON_OBJECT('name', 'jumlah_anggota_pindah', 'label', 'Jumlah Anggota Keluarga yang Pindah', 'type', 'number', 'required', true)
   ), '1-3 Hari Kerja', 1),

  ('SP-SKCK', 'Surat Permohonan SKCK', 'Surat Permohonan',
   'Surat pengantar permohonan pembuatan Surat Keterangan Catatan Kepolisian (SKCK).',
   JSON_ARRAY('KTP Pemohon', 'Kartu Keluarga (KK)', 'Tujuan pengurusan SKCK'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'tempat_lahir', 'label', 'Tempat Lahir', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'tanggal_lahir', 'label', 'Tanggal Lahir', 'type', 'date', 'required', true),
     JSON_OBJECT('name', 'agama', 'label', 'Agama', 'type', 'select', 'required', true, 'options', JSON_ARRAY('Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu')),
     JSON_OBJECT('name', 'pekerjaan', 'label', 'Pekerjaan', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'keperluan', 'label', 'Keperluan SKCK', 'type', 'textarea', 'required', true, 'placeholder', 'Contoh: Melamar Pekerjaan / Pendaftaran CPNS')
   ), '1-2 Hari Kerja', 1),

  ('SP-IZIN-TERLAMBAT', 'Surat Permohonan Izin Terlambat', 'Surat Permohonan',
   'Surat permohonan keterangan izin terlambat untuk keperluan sekolah, kampus, atau instansi kerja.',
   JSON_ARRAY('KTP Pemohon / Identitas Diri', 'Alasan dan waktu kejadian'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'instansi_tujuan', 'label', 'Instansi / Sekolah / Perusahaan Tujuan', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'tanggal_izin', 'label', 'Tanggal Keterangan', 'type', 'date', 'required', true),
     JSON_OBJECT('name', 'alasan', 'label', 'Alasan Keterlambatan', 'type', 'textarea', 'required', true)
   ), '1 Hari Kerja', 1),

  ('SP-IZIN-KERAMAIAN', 'Surat Permohonan Izin Keramaian', 'Surat Permohonan',
   'Surat pengantar desa untuk permohonan izin penyelenggaraan kegiatan atau hajatan yang mengundang keramaian.',
   JSON_ARRAY('KTP Penanggung Jawab Acara', 'Detail nama kegiatan, waktu, dan lokasi acara'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'nama_acara', 'label', 'Nama / Jenis Kegiatan', 'type', 'text', 'required', true, 'placeholder', 'Contoh: Resepsi Pernikahan / Pengajian / Lomba Desa'),
     JSON_OBJECT('name', 'tanggal_acara', 'label', 'Tanggal Pelaksanaan', 'type', 'date', 'required', true),
     JSON_OBJECT('name', 'waktu_acara', 'label', 'Waktu Pelaksanaan', 'type', 'text', 'required', true, 'placeholder', 'Contoh: 09.00 - 16.00 WIB'),
     JSON_OBJECT('name', 'lokasi_acara', 'label', 'Lokasi Acara', 'type', 'textarea', 'required', true),
     JSON_OBJECT('name', 'perkiraan_peserta', 'label', 'Perkiraan Jumlah Peserta/Tamu', 'type', 'number', 'required', true)
   ), '1-3 Hari Kerja', 1),

  ('SP-KTP', 'Surat Permohonan KTP', 'Surat Permohonan',
   'Surat pengantar desa untuk permohonan perekaman baru, perpanjangan, atau penggantian KTP elektronik.',
   JSON_ARRAY('Kartu Keluarga (KK)', 'Alasan permohonan KTP (Baru / Hilang / Rusak / Perubahan Data)'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'no_kk', 'label', 'Nomor Kartu Keluarga (KK)', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'jenis_permohonan', 'label', 'Jenis Permohonan KTP', 'type', 'select', 'required', true, 'options', JSON_ARRAY('Pembuatan Baru', 'Hilang', 'Rusak', 'Perubahan Data')),
     JSON_OBJECT('name', 'keterangan_tambahan', 'label', 'Keterangan Tambahan', 'type', 'textarea', 'required', false)
   ), '1-2 Hari Kerja', 1),

  ('SURAT-PERNIKAHAN', 'Surat Pernikahan', 'Surat Pernikahan',
   'Formulir pengantar administrasi pernikahan (N1-N4) sesuai format Data Calon Suami pada SOP DesaDigital.',
   JSON_ARRAY('KTP & KK Calon Suami dan Calon Istri', 'Identitas Orang Tua kedua mempelai', 'Keterangan rencana tanggal & tempat akad'),
   JSON_ARRAY(
     JSON_OBJECT('name', 'nik_calon_suami', 'label', 'No. Induk Kependudukan Calon Suami', 'type', 'text', 'required', true, 'placeholder', '16 digit NIK Calon Suami'),
     JSON_OBJECT('name', 'nama_calon_suami', 'label', 'Nama Calon Suami', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'tempat_lahir_calon_suami', 'label', 'Tempat Lahir Calon Suami', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'tanggal_lahir_calon_suami', 'label', 'Tanggal Lahir Calon Suami', 'type', 'date', 'required', true),
     JSON_OBJECT('name', 'agama_calon_suami', 'label', 'Agama Calon Suami', 'type', 'select', 'required', true, 'options', JSON_ARRAY('Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu')),
     JSON_OBJECT('name', 'pekerjaan_calon_suami', 'label', 'Pekerjaan Calon Suami', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'alamat_calon_suami', 'label', 'Alamat Calon Suami', 'type', 'textarea', 'required', true),
     JSON_OBJECT('name', 'nama_orang_tua_calon_suami', 'label', 'Nama Orang Tua Calon Suami', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'nama_calon_istri', 'label', 'Nama Calon Istri', 'type', 'text', 'required', true),
     JSON_OBJECT('name', 'nik_calon_istri', 'label', 'NIK Calon Istri', 'type', 'text', 'required', true, 'placeholder', '16 digit NIK Calon Istri'),
     JSON_OBJECT('name', 'tanggal_rencana_nikah', 'label', 'Rencana Tanggal Akad Nikah', 'type', 'date', 'required', true)
   ), '2-3 Hari Kerja', 1);

-- D. Berita, Edukasi & Pengumuman Contoh
INSERT INTO `postingan` (`id_penulis`, `kategori`, `sub_kategori`, `judul`, `slug`, `ringkasan`, `konten`, `gambar`, `tautan_video`, `status`, `diterbitkan_pada`) VALUES
  (NULL, 'berita', 'Pemerintahan', 'Peluncuran Layanan Administrasi DesaDigital Terpadu', 'peluncuran-layanan-administrasi-desadigital-terpadu',
   'Pemerintah desa meluncurkan sistem DesaDigital untuk mempermudah pengajuan surat, pengaduan masyarakat, serta transparansi anggaran desa.',
   'Pemerintah desa resmi menghadirkan platform DesaDigital sebagai wujud modernisasi pelayanan publik tingkat desa. Melalui portal ini, warga dapat mengakses informasi desa secara terbuka, mengajukan 16 jenis layanan E-Surat, melaporkan kejadian darurat, menyampaikan pengaduan melalui E-Complain, serta mempromosikan produk UMKM lokal di fitur Market.\n\nLangkah ini diharapkan dapat memangkas waktu antrean administrasi dan meningkatkan partisipasi warga dalam pembangunan desa.',
   '/uploads/public/berita-peluncuran.svg', NULL, 'published', '2026-11-20 09:00:00'),

  (NULL, 'berita', 'Pembangunan', 'Musyawarah Perencanaan Pembangunan Desa Tahun Anggaran Mendatang', 'musyawarah-perencanaan-pembangunan-desa',
   'Warga dan perangkat desa bermusyawarah menyusun prioritas pembangunan infrastruktur, ketahanan pangan, dan pemberdayaan UMKM.',
   'Musyawarah Perencanaan Pembangunan Desa (Musrenbangdes) berlangsung di Balai Desa dengan melibatkan tokoh masyarakat, perwakilan dusun, BPD, serta kelompok pemuda dan perempuan.\n\nBeberapa program prioritas yang disepakati meliputi perbaikan saluran irigasi pertanian, peningkatan jalan usaha tani, pelatihan pemasaran digital bagi pelaku UMKM desa, serta penguatan posyandu dan layanan kesehatan masyarakat.',
   '/uploads/public/berita-musrenbang.svg', NULL, 'published', '2026-11-25 10:30:00'),

  (NULL, 'pengumuman', 'Pelayanan', 'Jadwal Pelayanan Administrasi Tatap Muka & Layanan Online 24 Jam', 'jadwal-pelayanan-administrasi-tatap-muka-dan-online',
   'Informasi jam operasional kantor desa serta panduan pengajuan surat online melalui akun DesaDigital warga.',
   'Pelayanan tatap muka di Kantor Balai Desa buka setiap hari Senin hingga Jumat pukul 08.00 - 15.00 WIB. Sementara itu, warga tetap dapat mengajukan permohonan surat kapan saja selama 24 jam melalui menu E-Surat pada dashboard warga DesaDigital.\n\nPastikan NIK 16 digit dan nomor WhatsApp aktif telah terdaftar dengan benar agar perangkat desa dapat menghubungi bila terdapat berkas yang perlu dilengkapi.',
   '/uploads/public/pengumuman-layanan.svg', NULL, 'published', '2026-12-01 08:00:00'),

  (NULL, 'edukasi', 'Program Desa', 'Panduan Lengkap Pengajuan E-Surat Online di DesaDigital', 'panduan-lengkap-pengajuan-e-surat-online',
   'Langkah-langkah praktis bagi warga untuk mendaftar dengan NIK, mengajukan surat keterangan, dan mengunduh dokumen hasil.',
   'Untuk menggunakan layanan E-Surat di DesaDigital:\n1. Siapkan KTP (16 digit NIK) dan nomor HP aktif (diutamakan WhatsApp).\n2. Daftarkan akun melalui halaman Registrasi Warga.\n3. Login menggunakan NIK dan password Anda.\n4. Pilih menu Layanan E-Surat, tentukan jenis surat yang dibutuhkan, dan baca persyaratan yang tertera.\n5. Isi formulir secara lengkap dan kirim pengajuan.\n6. Pantau status pengajuan secara real-time (Diajukan -> Sedang Ditinjau -> Disetujui -> Selesai) dan unduh dokumen resmi jika sudah diunggah oleh petugas desa.',
   '/uploads/public/edukasi-esurat.svg', NULL, 'published', '2026-11-28 14:00:00'),

  (NULL, 'edukasi', 'Video Edukasi', 'Sosialisasi Pemilahan Sampah Rumah Tangga & Bank Sampah Desa', 'sosialisasi-pemilahan-sampah-rumah-tangga',
   'Edukasi warga tentang pengelolaan sampah organik dan anorganik untuk menjaga kebersihan lingkungan sekaligus bernilai ekonomis.',
   'Program Desa Bersih dan Sehat mengajak setiap rumah tangga memilah sampah sejak dari dapur. Sampah organik dapat diolah menjadi kompos untuk pekarangan warga, sedangkan sampah anorganik terpilah seperti botol plastik dan kardus dapat disetorkan ke Bank Sampah Desa.\n\nSimak materi dokumentasi kegiatan dan video edukasi yang disajikan perangkat desa untuk informasi jadwal penimbangan rutin di tiap RW.',
   '/uploads/public/edukasi-sampah.svg', 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'published', '2026-12-02 11:00:00');

-- E. Data Contoh Statistik Demografi (Ditandai is_demo = 1)
INSERT INTO `statistik_demografi` (`kategori`, `nama_indikator`, `nilai`, `satuan`, `tahun`, `keterangan`, `adalah_demo`) VALUES
  ('Umum', 'Jumlah Penduduk Total', 3420, 'Jiwa', 2026, 'Data simulasi agregat kependudukan', 1),
  ('Umum', 'Jumlah Kepala Keluarga', 1045, 'KK', 2026, 'Data simulasi jumlah KK terdaftar', 1),
  ('Umum', 'Luas Wilayah Desa', 485.50, 'Hektar', 2026, 'Data simulasi luas wilayah administratif', 1),
  ('Umum', 'Status Kemajuan Desa (IDM)', 0.7845, 'Indeks (Maju)', 2026, 'Data simulasi Indeks Desa Membangun', 1),
  ('Jenis Kelamin', 'Laki-laki', 1735, 'Jiwa', 2026, 'Data simulasi komposisi jenis kelamin', 1),
  ('Jenis Kelamin', 'Perempuan', 1685, 'Jiwa', 2026, 'Data simulasi komposisi jenis kelamin', 1),
  ('Pendidikan', 'SD / Sederajat', 890, 'Jiwa', 2026, 'Data simulasi tingkat pendidikan', 1),
  ('Pendidikan', 'SMP / Sederajat', 760, 'Jiwa', 2026, 'Data simulasi tingkat pendidikan', 1),
  ('Pendidikan', 'SMA / SMK / Sederajat', 1050, 'Jiwa', 2026, 'Data simulasi tingkat pendidikan', 1),
  ('Pendidikan', 'Diploma / Sarjana (D1-S2)', 340, 'Jiwa', 2026, 'Data simulasi tingkat pendidikan', 1),
  ('Pendidikan', 'Belum / Tidak Sekolah', 380, 'Jiwa', 2026, 'Data simulasi usia balita & non-sekolah', 1),
  ('Pekerjaan', 'Petani / Pekebun', 940, 'Jiwa', 2026, 'Data simulasi mata pencaharian', 1),
  ('Pekerjaan', 'Pedagang / Wirausaha UMKM', 485, 'Jiwa', 2026, 'Data simulasi mata pencaharian', 1),
  ('Pekerjaan', 'Karyawan Swasta / Buruh', 610, 'Jiwa', 2026, 'Data simulasi mata pencaharian', 1),
  ('Pekerjaan', 'ASN / TNI / Polri', 125, 'Jiwa', 2026, 'Data simulasi mata pencaharian', 1),
  ('Pekerjaan', 'Pelajar / Mahasiswa', 720, 'Jiwa', 2026, 'Data simulasi kelompok belajar', 1),
  ('Pekerjaan', 'Mengurus Rumah Tangga & Lainnya', 540, 'Jiwa', 2026, 'Data simulasi aktivitas lainnya', 1);

-- F. Data Contoh Transparansi APBDesa (Ditandai is_demo = 1)
INSERT INTO `keuangan_desa` (`tahun_anggaran`, `jenis_anggaran`, `kategori`, `deskripsi`, `jumlah_anggaran`, `jumlah_realisasi`, `status_publikasi`, `adalah_demo`) VALUES
  (2026, 'pendapatan', 'Pendapatan Asli Desa (PADes)', 'Hasil usaha desa, pasar desa, dan pengelolaan aset desa (Data Simulasi)', 145000000.00, 128500000.00, 'published', 1),
  (2026, 'pendapatan', 'Dana Desa (DD)', 'Transfer APBN untuk pembangunan dan pemberdayaan desa (Data Simulasi)', 980000000.00, 882000000.00, 'published', 1),
  (2026, 'pendapatan', 'Alokasi Dana Desa (ADD)', 'Bagian dana perimbangan yang diterima kabupaten untuk desa (Data Simulasi)', 420000000.00, 395000000.00, 'published', 1),
  (2026, 'pendapatan', 'Bagi Hasil Pajak & Retribusi', 'Penerimaan bagi hasil pajak daerah dan retribusi daerah (Data Simulasi)', 65000000.00, 58000000.00, 'published', 1),
  (2026, 'belanja', 'Penyelenggaraan Pemerintahan Desa', 'Operasional kantor desa, penghasilan tetap, dan layanan digital (Data Simulasi)', 460000000.00, 415000000.00, 'published', 1),
  (2026, 'belanja', 'Pelaksanaan Pembangunan Desa', 'Infrastruktur jalan lingkungan, drainase, dan fasilitas umum (Data Simulasi)', 620000000.00, 545000000.00, 'published', 1),
  (2026, 'belanja', 'Pembinaan Kemasyarakatan', 'Kegiatan karang taruna, posyandu, keamanan, dan lembaga desa (Data Simulasi)', 185000000.00, 162000000.00, 'published', 1),
  (2026, 'belanja', 'Pemberdayaan Masyarakat', 'Pelatihan UMKM, ketahanan pangan, dan peningkatan kapasitas warga (Data Simulasi)', 215000000.00, 190000000.00, 'published', 1),
  (2026, 'belanja', 'Penanggulangan Bencana & Darurat', 'Alokasi tanggap darurat, kebencanaan, dan bantuan mendesak (Data Simulasi)', 80000000.00, 52000000.00, 'published', 1),
  (2026, 'pembiayaan', 'SILPA Tahun Sebelumnya', 'Sisa Lebih Perhitungan Anggaran tahun anggaran sebelumnya (Data Simulasi)', 50000000.00, 50000000.00, 'published', 1),
  (2026, 'pembiayaan', 'Penyertaan Modal BUMDes', 'Penguatan permodalan unit usaha milik desa (Data Simulasi)', 100000000.00, 100000000.00, 'published', 1);

-- G. Galeri Dokumentasi Desa (Data Simulasi)
INSERT INTO `galeri_desa` (`judul`, `kategori`, `gambar`, `deskripsi`, `tanggal`, `status`, `dibuat_oleh`) VALUES
  ('Pelayanan Digital Terpadu Balai Desa', 'Pemerintahan', '/uploads/public/galeri-pelayanan.svg', 'Dokumentasi simulasi layanan administrasi berbasis DesaDigital.', '2026-11-18', 'published', NULL),
  ('Gotong Royong Kebersihan Lingkungan', 'Kegiatan Warga', '/uploads/public/galeri-gotongroyong.svg', 'Dokumentasi simulasi kerja bakti warga membersihkan saluran air.', '2026-11-22', 'published', NULL),
  ('Bazar Produk UMKM Warga Desa', 'Ekonomi Lokal', '/uploads/public/galeri-umkm.svg', 'Dokumentasi simulasi pameran produk lokal desa dari kategori Dapur hingga Fashion.', '2026-11-29', 'published', NULL);

