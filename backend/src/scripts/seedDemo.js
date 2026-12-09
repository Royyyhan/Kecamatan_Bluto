const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
require('../config/env');
const { pool, testDatabaseConnection } = require('../config/database');
const { DIRECTORIES } = require('../middlewares/upload');

function makeSvgCard({ width = 800, height = 500, bgStart = '#065f46', bgEnd = '#047857', accent = '#10b981', badge = 'DESADIGITAL', title = 'DesaDigital', subtitle = 'Portal Resmi Desa' }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bgStart}"/>
      <stop offset="100%" stop-color="${bgEnd}"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#g)" rx="20"/>
  <circle cx="${width - 90}" cy="90" r="130" fill="${accent}" opacity="0.18"/>
  <circle cx="80" cy="${height - 40}" r="110" fill="#ffffff" opacity="0.08"/>
  <rect x="48" y="48" width="180" height="34" rx="17" fill="#ffffff" opacity="0.18"/>
  <text x="138" y="70" font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="700" fill="#ffffff" text-anchor="middle">${badge}</text>
  <text x="48" y="${Math.round(height * 0.56)}" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="700" fill="#ffffff">${title}</text>
  <text x="48" y="${Math.round(height * 0.68)}" font-family="Segoe UI, Arial, sans-serif" font-size="18" fill="#d1fae5">${subtitle}</text>
</svg>`;
}

function generatePublicAssets() {
  const assets = [
    {
      file: 'logo-desadigital.svg',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
        <rect width="128" height="128" rx="28" fill="#047857"/>
        <path d="M64 22L24 52v50h26V74h28v28h26V52L64 22z" fill="#ffffff"/>
        <circle cx="64" cy="54" r="8" fill="#047857"/>
      </svg>`,
    },
    {
      file: 'banner-desa.svg',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="540" viewBox="0 0 1400 540">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#022c22"/>
      <stop offset="55%" stop-color="#065f46"/>
      <stop offset="100%" stop-color="#047857"/>
    </linearGradient>
    <linearGradient id="hill1" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#10b981" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#022c22" stop-opacity="0.1"/>
    </linearGradient>
  </defs>
  <rect width="1400" height="540" fill="url(#bg)"/>
  <circle cx="1180" cy="110" r="170" fill="#34d399" opacity="0.12"/>
  <circle cx="1180" cy="110" r="105" fill="#6ee7b7" opacity="0.12"/>
  <path d="M0 400 Q 340 280 720 380 T 1400 320 L 1400 540 L 0 540 Z" fill="url(#hill1)"/>
  <path d="M0 450 Q 420 350 860 430 T 1400 400 L 1400 540 L 0 540 Z" fill="#064e3b" opacity="0.45"/>
  <g opacity="0.14" stroke="#a7f3d0" stroke-width="1.5" fill="none">
    <circle cx="1050" cy="240" r="45"/>
    <circle cx="1260" cy="290" r="65"/>
    <path d="M980 240 H1340 M1050 180 V320 M1260 210 V360"/>
  </g>
</svg>`,
    },
    {
      file: 'berita-peluncuran.svg',
      svg: makeSvgCard({ badge: 'BERITA DESA', title: 'Layanan DesaDigital Terpadu', subtitle: 'Transformasi Pelayanan Publik Digital' }),
    },
    {
      file: 'berita-musrenbang.svg',
      svg: makeSvgCard({ bgStart: '#0f766e', bgEnd: '#115e59', badge: 'PEMBANGUNAN', title: 'Musrenbang Desa Partisipatif', subtitle: 'Perencanaan Pembangunan Berkelanjutan' }),
    },
    {
      file: 'pengumuman-layanan.svg',
      svg: makeSvgCard({ bgStart: '#1d4ed8', bgEnd: '#1e40af', accent: '#60a5fa', badge: 'PENGUMUMAN', title: 'Jadwal Pelayanan Balai Desa', subtitle: 'Tatap Muka &amp; Layanan Online 24 Jam' }),
    },
    {
      file: 'edukasi-esurat.svg',
      svg: makeSvgCard({ bgStart: '#047857', bgEnd: '#059669', badge: 'EDUKASI WARGA', title: 'Panduan Pengajuan E-Surat', subtitle: '16 Layanan Surat Online dalam Satu Portal' }),
    },
    {
      file: 'edukasi-sampah.svg',
      svg: makeSvgCard({ bgStart: '#15803d', bgEnd: '#166534', badge: 'VIDEO EDUKASI', title: 'Bank Sampah &amp; Lingkungan Bersih', subtitle: 'Dokumentasi &amp; Edukasi Program Desa' }),
    },
    {
      file: 'berita-default.svg',
      svg: makeSvgCard({ badge: 'INFORMASI DESA', title: 'Kabar Terbaru DesaDigital', subtitle: 'Informasi Resmi Pemerintah Desa' }),
    },
    {
      file: 'galeri-pelayanan.svg',
      svg: makeSvgCard({ badge: 'GALERI DESA', title: 'Pelayanan Balai DesaDigital', subtitle: 'Dokumentasi Simulasi Pelayanan Warga' }),
    },
    {
      file: 'galeri-gotongroyong.svg',
      svg: makeSvgCard({ bgStart: '#0f766e', bgEnd: '#0d9488', badge: 'KEGIATAN WARGA', title: 'Gotong Royong Lingkungan', subtitle: 'Kerja Bakti Kebersihan Saluran &amp; Jalan' }),
    },
    {
      file: 'galeri-umkm.svg',
      svg: makeSvgCard({ bgStart: '#b45309', bgEnd: '#d97706', accent: '#fbbf24', badge: 'EKONOMI LOKAL', title: 'Bazar Produk UMKM Desa', subtitle: 'Pemberdayaan Produk Unggulan Warga' }),
    },
    {
      file: 'produk-default.svg',
      svg: makeSvgCard({ bgStart: '#065f46', bgEnd: '#10b981', badge: 'MARKET UMKM', title: 'Produk Unggulan Warga', subtitle: 'Karya Asli UMKM DesaDigital' }),
    },
    {
      file: 'produk-buku.svg',
      svg: makeSvgCard({ bgStart: '#1e3a8a', bgEnd: '#2563eb', accent: '#93c5fd', badge: 'KATEGORI BUKU', title: 'Buku Panduan Pertanian Organik', subtitle: 'Produk Literasi UMKM Desa (Simulasi)' }),
    },
    {
      file: 'produk-dapur.svg',
      svg: makeSvgCard({ bgStart: '#b45309', bgEnd: '#ea580c', accent: '#fdba74', badge: 'KATEGORI DAPUR', title: 'Ikan &amp; Teri Crispy Khas Desa', subtitle: 'Olahan Kuliner UMKM Desa (Simulasi)' }),
    },
    {
      file: 'produk-elektronik.svg',
      svg: makeSvgCard({ bgStart: '#334155', bgEnd: '#475569', accent: '#94a3b8', badge: 'KATEGORI ELEKTRONIK', title: 'Lampu Tenaga Surya Portable', subtitle: 'Perlengkapan Elektronik Warga (Simulasi)' }),
    },
    {
      file: 'produk-fashion.svg',
      svg: makeSvgCard({ bgStart: '#831843', bgEnd: '#be185d', accent: '#f9a8d4', badge: 'KATEGORI FASHION', title: 'Kain Tenun &amp; Batik Tulis Desa', subtitle: 'Kerajinan Fashion UMKM Desa (Simulasi)' }),
    },
  ];

  fs.mkdirSync(DIRECTORIES.public, { recursive: true });
  for (const item of assets) {
    fs.writeFileSync(path.join(DIRECTORIES.public, item.file), item.svg, 'utf8');
  }
  console.log(`[Assets] ${assets.length} aset gambar SVG publik berhasil dibuat di uploads/public/.`);
}

async function seedDemoData() {
  await testDatabaseConnection();
  generatePublicAssets();

  const demoNik = process.env.DEMO_USER_NIK || '3301010101010002';
  const demoPassword = process.env.DEMO_USER_PASSWORD;

  let demoUserId = null;
  const [existingUser] = await pool.execute('SELECT id FROM pengguna WHERE nik = ? LIMIT 1', [demoNik]);

  if (existingUser.length > 0) {
    demoUserId = existingUser[0].id;
  } else if (demoPassword) {
    const hash = await bcrypt.hash(demoPassword, 10);
    const [res] = await pool.execute(
      `INSERT INTO pengguna (nik, nama, no_hp, kata_sandi_hash, peran, alamat, status)
       VALUES (?, 'Budi Santoso (Warga Contoh)', '081234567890', ?, 'user', 'Dusun Krajan RT 02 RW 01, DesaDigital', 'active')`,
      [demoNik, hash]
    );
    demoUserId = res.insertId;
    console.log(`[SeedDemo] Akun warga demo dibuat (ID: ${demoUserId}).`);
  }

  // Pastikan ada user pemilik produk jika belum ada user sama sekali
  if (!demoUserId) {
    const [anyUser] = await pool.execute('SELECT id FROM pengguna ORDER BY id ASC LIMIT 1');
    if (anyUser.length > 0) {
      demoUserId = anyUser[0].id;
    }
  }

  if (demoUserId) {
    const [[{ prodCount }]] = await pool.execute('SELECT COUNT(*) AS prodCount FROM produk');
    if (prodCount === 0) {
      const [cats] = await pool.execute('SELECT id, slug FROM kategori_produk');
      const catMap = Object.fromEntries(cats.map((c) => [c.slug, c.id]));

      const demoProducts = [
        {
          id_kategori: catMap.dapur,
          nama_produk: 'Ikan Crispy Gurih UMKM (Simulasi)',
          deskripsi: 'Camilan ikan crispy renyah hasil olahan kelompok UMKM kuliner desa tanpa bahan pengawet. Cocok untuk oleh-oleh keluarga.',
          harga: 20000,
          kontak_penjual: '081234567890',
          foto: '/uploads/public/produk-dapur.svg',
        },
        {
          id_kategori: catMap.dapur,
          nama_produk: 'Teri Crispy Balado Kemasan 150gr (Simulasi)',
          deskripsi: 'Teri pilihan dengan bumbu rempah tradisional desa, dikemas higienis siap saji.',
          harga: 25000,
          kontak_penjual: '081234567891',
          foto: '/uploads/public/produk-dapur.svg',
        },
        {
          id_kategori: catMap.buku,
          nama_produk: 'Buku Panduan Budidaya Pertanian Organik (Simulasi)',
          deskripsi: 'Buku saku panduan pembuatan kompos dan pupuk organik cair karya komunitas literasi desa.',
          harga: 35000,
          kontak_penjual: '081234567892',
          foto: '/uploads/public/produk-buku.svg',
        },
        {
          id_kategori: catMap.elektronik,
          nama_produk: 'Lampu Emergency Tenaga Surya 20W (Simulasi)',
          deskripsi: 'Lampu penerangan hemat energi dengan panel surya mini yang dirakit oleh bengkel elektronika pemuda desa.',
          harga: 125000,
          kontak_penjual: '081234567893',
          foto: '/uploads/public/produk-elektronik.svg',
        },
        {
          id_kategori: catMap.fashion,
          nama_produk: 'Syal Batik Tulis Motif Desa (Simulasi)',
          deskripsi: 'Karya kerajinan batik tulis dengan pewarna alami hasil produksi pengrajin UMKM desa.',
          harga: 95000,
          kontak_penjual: '081234567894',
          foto: '/uploads/public/produk-fashion.svg',
        },
      ];

      for (const p of demoProducts) {
        if (!p.id_kategori) continue;
        await pool.execute(
          `INSERT INTO produk (id_kategori, dibuat_oleh, nama_produk, deskripsi, harga, kontak_penjual, foto, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'published')`,
          [p.id_kategori, demoUserId, p.nama_produk, p.deskripsi, p.harga, p.kontak_penjual, p.foto]
        );
      }
      console.log('[SeedDemo] 5 produk UMKM simulasi berhasil ditambahkan.');
    }
  } else {
    console.log('[SeedDemo] Belum ada user di database; aset gambar publik tetap dibuat. Jalankan seed:admin atau registrasi warga terlebih dahulu untuk seed produk.');
  }

  await pool.end();
}

seedDemoData().catch((err) => {
  console.error('[SeedDemo] Gagal:', err.message);
  process.exit(1);
});

