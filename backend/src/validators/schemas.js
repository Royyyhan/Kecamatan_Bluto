const { z } = require('zod');

const nikSchema = z
  .string({ required_error: 'NIK wajib diisi.' })
  .trim()
  .regex(/^\d{16}$/, 'NIK harus terdiri dari tepat 16 digit angka.');

const phoneSchema = z
  .string({ required_error: 'Nomor HP wajib diisi.' })
  .trim()
  .regex(/^[0-9+\-\s]{9,20}$/, 'Nomor HP tidak valid (minimal 9 digit angka).');

const registerSchema = z
  .object({
    nik: nikSchema,
    nama: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter.').max(120),
    no_hp: phoneSchema,
    alamat: z.string().trim().min(5, 'Alamat lengkap minimal 5 karakter.').max(500),
    password: z.string().min(6, 'Password minimal 6 karakter.').max(100),
    confirmPassword: z.string().min(6, 'Konfirmasi password wajib diisi.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Konfirmasi password tidak cocok.',
    path: ['confirmPassword'],
  });

const loginSchema = z.object({
  nik: nikSchema,
  password: z.string().min(1, 'Password wajib diisi.'),
});

const profileUpdateSchema = z.object({
  nama: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter.').max(120),
  no_hp: phoneSchema,
  alamat: z.string().trim().min(5, 'Alamat lengkap minimal 5 karakter.').max(500),
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Password lama wajib diisi.'),
    newPassword: z.string().min(6, 'Password baru minimal 6 karakter.').max(100),
    confirmPassword: z.string().min(6, 'Konfirmasi password baru wajib diisi.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Konfirmasi password baru tidak cocok.',
    path: ['confirmPassword'],
  });

const adminUserUpdateSchema = z.object({
  nama: z.string().trim().min(3).max(120),
  no_hp: phoneSchema,
  alamat: z.string().trim().min(5).max(500),
  status: z.enum(['active', 'inactive']).optional(),
});

const adminUserStatusSchema = z.object({
  status: z.enum(['active', 'inactive']),
});

const suratUrgencySchema = z.enum(['Secepatnya', 'Besok', 'Dalam 3 hari', 'Tidak mendesak']);

const suratCreateSchema = z.object({
  id_jenis_layanan: z.coerce.number().int().positive('Jenis layanan surat wajib dipilih.'),
  data_formulir: z.union([z.record(z.any()), z.string()]),
  urgensi: suratUrgencySchema.default('Tidak mendesak'),
});

const suratStatusSchema = z.object({
  status: z.enum(['Diajukan', 'Sedang Ditinjau', 'Perlu Perbaikan', 'Disetujui', 'Ditolak', 'Selesai']),
  catatan_admin: z.string().trim().max(1000).optional().nullable(),
}).superRefine((data, ctx) => {
  if (['Perlu Perbaikan', 'Ditolak'].includes(data.status) && (data.catatan_admin || '').trim().length < 3) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['catatan_admin'],
      message: 'Alasan wajib diisi minimal 3 karakter untuk meminta perbaikan atau menolak pengajuan.',
    });
  }
});

const emergencyCreateSchema = z.object({
  jenis_kejadian: z.string().trim().min(2, 'Jenis kejadian wajib dipilih.').max(100),
  judul: z.string().trim().min(4, 'Judul kejadian minimal 4 karakter.').max(150),
  lokasi: z.string().trim().min(4, 'Lokasi kejadian wajib diisi.').max(255),
  deskripsi: z.string().trim().min(10, 'Deskripsi kejadian minimal 10 karakter.').max(2000),
});

const emergencyStatusSchema = z.object({
  status: z.enum(['Baru', 'Diproses', 'Selesai']),
  catatan_admin: z.string().trim().max(1000).optional().nullable(),
});

const complaintCreateSchema = z.object({
  judul: z.string().trim().min(4, 'Judul komplain minimal 4 karakter.').max(150),
  keterangan: z.string().trim().min(10, 'Keterangan komplain minimal 10 karakter.').max(2000),
});

const complaintStatusSchema = z.object({
  status: z.enum(['Baru', 'Sedang Diproses', 'Selesai', 'Ditolak']),
  tanggapan_admin: z.string().trim().max(1500).optional().nullable(),
});

const productCreateSchema = z.object({
  id_kategori: z.coerce.number().int().positive('Kategori produk wajib dipilih.'),
  nama_produk: z.string().trim().min(3, 'Nama produk minimal 3 karakter.').max(150),
  deskripsi: z.string().trim().min(10, 'Deskripsi produk minimal 10 karakter.').max(2000),
  harga: z.coerce.number().min(0, 'Harga tidak boleh negatif.'),
  kontak_penjual: z.string().trim().max(30).optional().nullable(),
});

const productStatusSchema = z.object({
  status: z.enum(['pending', 'published', 'rejected', 'archived']),
  catatan_admin: z.string().trim().max(500).optional().nullable(),
});

const postSchema = z.object({
  kategori: z.enum(['berita', 'edukasi', 'pengumuman']),
  sub_kategori: z.string().trim().max(80).optional().nullable(),
  judul: z.string().trim().min(5, 'Judul minimal 5 karakter.').max(200),
  ringkasan: z.string().trim().min(10, 'Ringkasan minimal 10 karakter.').max(1000),
  konten: z.string().trim().min(20, 'Konten minimal 20 karakter.'),
  tautan_video: z.string().trim().max(255).optional().nullable(),
  status: z.enum(['draft', 'published']).default('published'),
  diterbitkan_pada: z.string().optional().nullable(),
});

const demografiSchema = z.object({
  kategori: z.string().trim().min(2).max(80),
  nama_indikator: z.string().trim().min(2).max(150),
  nilai: z.coerce.number().min(0),
  satuan: z.string().trim().min(1).max(40).default('Jiwa'),
  tahun: z.coerce.number().int().min(2000).max(2100),
  keterangan: z.string().trim().max(255).optional().nullable(),
  adalah_demo: z.coerce.number().int().min(0).max(1).optional(),
});

const keuanganSchema = z.object({
  tahun_anggaran: z.coerce.number().int().min(2000).max(2100),
  jenis_anggaran: z.enum(['pendapatan', 'belanja', 'pembiayaan']),
  kategori: z.string().trim().min(2).max(120),
  deskripsi: z.string().trim().min(3).max(255),
  jumlah_anggaran: z.coerce.number().min(0),
  jumlah_realisasi: z.coerce.number().min(0),
  status_publikasi: z.enum(['draft', 'published']).default('published'),
  adalah_demo: z.coerce.number().int().min(0).max(1).optional(),
});

const profilDesaSchema = z.object({
  nama_desa: z.string().trim().min(3).max(120),
  kecamatan: z.string().trim().max(120).optional().nullable(),
  kabupaten: z.string().trim().max(120).optional().nullable(),
  provinsi: z.string().trim().max(120).optional().nullable(),
  kode_pos: z.string().trim().max(10).optional().nullable(),
  tagline: z.string().trim().max(255).optional().nullable(),
  deskripsi: z.string().trim().optional().nullable(),
  sejarah: z.string().trim().optional().nullable(),
  visi: z.string().trim().optional().nullable(),
  misi: z.string().trim().optional().nullable(),
  kondisi_geografis: z.string().trim().optional().nullable(),
  sambutan_kepala_desa: z.string().trim().optional().nullable(),
  nama_kepala_desa: z.string().trim().max(120).optional().nullable(),
  perangkat_desa: z.union([z.array(z.any()), z.string()]).optional().nullable(),
  alamat: z.string().trim().optional().nullable(),
  telepon: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().max(120).optional().nullable(),
  jam_pelayanan: z.string().trim().max(150).optional().nullable(),
});

module.exports = {
  registerSchema,
  loginSchema,
  profileUpdateSchema,
  changePasswordSchema,
  adminUserUpdateSchema,
  adminUserStatusSchema,
  suratCreateSchema,
  suratUrgencySchema,
  suratStatusSchema,
  emergencyCreateSchema,
  emergencyStatusSchema,
  complaintCreateSchema,
  complaintStatusSchema,
  productCreateSchema,
  productStatusSchema,
  postSchema,
  demografiSchema,
  keuanganSchema,
  profilDesaSchema,
};

