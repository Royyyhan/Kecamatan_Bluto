const { pool } = require('../config/database');
const { profilDesaSchema } = require('../validators/schemas');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const { safeJsonParse } = require('../utils/slugify');
const { recordAuditLog } = require('../utils/auditLogger');
const { savePublicUploadToDb } = require('../utils/fileStorage');

async function getPublicProfilDesa(_req, res, next) {
  try {
    const [rows] = await pool.execute('SELECT * FROM village_profile ORDER BY id ASC LIMIT 1');
    const profile = rows[0] || null;
    if (profile) {
      profile.perangkat_desa = safeJsonParse(profile.perangkat_desa, []);
    }

    const [gallery] = await pool.execute(
      `SELECT id, judul, kategori, gambar, deskripsi, tanggal
       FROM gallery_items WHERE status = 'published' ORDER BY tanggal DESC, id DESC LIMIT 12`
    );

    return successResponse(res, {
      message: 'Profil desa berhasil diambil.',
      data: {
        profile,
        gallery,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function adminUpdateProfilDesa(req, res, next) {
  try {
    const parsed = profilDesaSchema.parse(req.body);
    const [existingRows] = await pool.execute('SELECT * FROM village_profile ORDER BY id ASC LIMIT 1');

    const perangkatJson = parsed.perangkat_desa
      ? JSON.stringify(
          typeof parsed.perangkat_desa === 'string'
            ? safeJsonParse(parsed.perangkat_desa, [])
            : parsed.perangkat_desa
        )
      : existingRows[0]?.perangkat_desa
        ? JSON.stringify(safeJsonParse(existingRows[0].perangkat_desa, []))
        : JSON.stringify([]);

    const logoFile = req.files?.logo?.[0];
    const bannerFile = req.files?.banner?.[0];
    const logoUrl = logoFile
      ? await savePublicUploadToDb(logoFile, 'village', req.user.id)
      : existingRows[0]?.logo || '/uploads/public/logo-desadigital.svg';
    const bannerUrl = bannerFile
      ? await savePublicUploadToDb(bannerFile, 'village', req.user.id)
      : existingRows[0]?.banner || '/uploads/public/banner-desa.svg';

    if (existingRows.length === 0) {
      await pool.execute(
        `INSERT INTO village_profile
         (nama_desa, kecamatan, kabupaten, provinsi, kode_pos, tagline, deskripsi, sejarah, visi, misi, kondisi_geografis, sambutan_kepala_desa, nama_kepala_desa, perangkat_desa, alamat, telepon, email, jam_pelayanan, logo, banner)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          parsed.nama_desa,
          parsed.kecamatan || null,
          parsed.kabupaten || null,
          parsed.provinsi || null,
          parsed.kode_pos || null,
          parsed.tagline || null,
          parsed.deskripsi || null,
          parsed.sejarah || null,
          parsed.visi || null,
          parsed.misi || null,
          parsed.kondisi_geografis || null,
          parsed.sambutan_kepala_desa || null,
          parsed.nama_kepala_desa || null,
          perangkatJson,
          parsed.alamat || null,
          parsed.telepon || null,
          parsed.email || null,
          parsed.jam_pelayanan || null,
          logoUrl,
          bannerUrl,
        ]
      );
    } else {
      await pool.execute(
        `UPDATE village_profile
         SET nama_desa = ?, kecamatan = ?, kabupaten = ?, provinsi = ?, kode_pos = ?,
             tagline = ?, deskripsi = ?, sejarah = ?, visi = ?, misi = ?,
             kondisi_geografis = ?, sambutan_kepala_desa = ?, nama_kepala_desa = ?,
             perangkat_desa = ?, alamat = ?, telepon = ?, email = ?, jam_pelayanan = ?,
             logo = ?, banner = ?
         WHERE id = ?`,
        [
          parsed.nama_desa,
          parsed.kecamatan || null,
          parsed.kabupaten || null,
          parsed.provinsi || null,
          parsed.kode_pos || null,
          parsed.tagline || null,
          parsed.deskripsi || null,
          parsed.sejarah || null,
          parsed.visi || null,
          parsed.misi || null,
          parsed.kondisi_geografis || null,
          parsed.sambutan_kepala_desa || null,
          parsed.nama_kepala_desa || null,
          perangkatJson,
          parsed.alamat || null,
          parsed.telepon || null,
          parsed.email || null,
          parsed.jam_pelayanan || null,
          logoUrl,
          bannerUrl,
          existingRows[0].id,
        ]
      );
    }

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'UPDATE_VILLAGE_PROFILE',
      tabelTerkait: 'village_profile',
      recordId: existingRows[0]?.id || 1,
      deskripsi: `Admin memperbarui profil dan pengaturan desa (${parsed.nama_desa}).`,
    });

    const [updatedRows] = await pool.execute('SELECT * FROM village_profile ORDER BY id ASC LIMIT 1');
    const updated = updatedRows[0];
    updated.perangkat_desa = safeJsonParse(updated.perangkat_desa, []);

    return successResponse(res, {
      message: 'Profil desa berhasil diperbarui.',
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

async function listGallery(_req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT * FROM gallery_items WHERE status = 'published' ORDER BY tanggal DESC, id DESC`
    );
    return successResponse(res, { message: 'Galeri desa berhasil diambil.', data: rows });
  } catch (err) {
    next(err);
  }
}

async function adminCreateGallery(req, res, next) {
  try {
    const { judul, kategori = 'Kegiatan Desa', deskripsi = '', tanggal = null } = req.body;
    if (!judul || judul.trim().length < 3) {
      return errorResponse(res, { statusCode: 400, message: 'Judul galeri minimal 3 karakter.' });
    }
    if (!req.file) {
      return errorResponse(res, { statusCode: 400, message: 'Foto galeri wajib diunggah.' });
    }
    const gambar = await savePublicUploadToDb(req.file, 'gallery', req.user.id);
    const [result] = await pool.execute(
      `INSERT INTO gallery_items (judul, kategori, gambar, deskripsi, tanggal, status, created_by)
       VALUES (?, ?, ?, ?, ?, 'published', ?)`,
      [judul.trim(), kategori.trim(), gambar, deskripsi.trim(), tanggal || new Date(), req.user.id]
    );
    const [rows] = await pool.execute('SELECT * FROM gallery_items WHERE id = ? LIMIT 1', [result.insertId]);
    return successResponse(res, { statusCode: 201, message: 'Foto galeri berhasil ditambahkan.', data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function adminDeleteGallery(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [rows] = await pool.execute('SELECT id FROM gallery_items WHERE id = ? LIMIT 1', [id]);
    if (rows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Item galeri tidak ditemukan.' });
    }
    await pool.execute('DELETE FROM gallery_items WHERE id = ?', [id]);
    return successResponse(res, { message: 'Item galeri berhasil dihapus.', data: null });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPublicProfilDesa,
  adminUpdateProfilDesa,
  listGallery,
  adminCreateGallery,
  adminDeleteGallery,
};

