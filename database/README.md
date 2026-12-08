# Database MySQL DesaDigital

Folder ini berisi skema database relasional dan data awal untuk aplikasi **DesaDigital**.

## Spesifikasi
- Engine: **MySQL 8.0+** (kompatibel MariaDB 10.6+)
- Storage Engine: **InnoDB**
- Charset / Collation: `utf8mb4` / `utf8mb4_unicode_ci`
- Nama Database: `desadigital`

## Daftar Tabel
1. `users` — Akun warga (`user`) dan aparat desa (`admin`), login menggunakan `nik` (16 digit) + password bcrypt.
2. `village_profile` — Profil desa, sejarah, visi misi, perangkat desa (JSON), alamat, dan aset visual.
3. `service_types` — Daftar 16 jenis layanan E-Surat sesuai SOP (11 Surat Keterangan, 4 Surat Permohonan, 1 Surat Pernikahan) lengkap dengan persyaratan & skema formulir dinamis.
4. `surat_applications` — Pengajuan surat warga beserta `form_data` (JSON), status alur, catatan admin, dan file dokumen hasil.
5. `emergency_reports` — Laporan kejadian darurat warga.
6. `complaints` — Pengaduan masyarakat (E-Complain).
7. `product_categories` — Kategori produk Market UMKM sesuai SOP (`Buku`, `Dapur`, `Elektronik`, `Fashion`).
8. `products` — Produk UMKM milik warga/admin beserta status moderasi.
9. `posts` — Berita, Edukasi, dan Pengumuman desa.
10. `demographic_statistics` — Statistik demografi agregat desa.
11. `village_finances` — Data transparansi APBDesa (pendapatan, belanja, pembiayaan) dan realisasi anggaran.
12. `gallery_items` — Dokumentasi galeri desa.
13. `audit_logs` — Jejak audit aktivitas penting admin (tanpa menyimpan password, token, atau kredensial rahasia).

## Cara Impor Database

### 1. Melalui MySQL CLI
```bash
mysql -u root -p < database/desadigital.sql
```
(Jika MySQL lokal tanpa password root, hapus `-p`).

### 2. Melalui phpMyAdmin / MySQL Workbench
1. Buka phpMyAdmin atau MySQL Workbench.
2. Pilih menu **Import** / **Run SQL Script**.
3. Pilih file `database/desadigital.sql` lalu jalankan.

## Pembuatan Akun Admin & Seeder Tambahan
File SQL ini tidak menanamkan password admin secara hardcode. Untuk membuat akun admin pertama secara aman (password di-hash dengan bcrypt dari environment/input), jalankan script di folder `backend`:

```bash
cd backend
npm run seed:admin
```
Untuk mengisi contoh produk UMKM & akun demo warga/pengujian yang aman:
```bash
npm run seed:demo
```

