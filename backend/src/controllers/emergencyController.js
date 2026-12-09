const fs = require('fs');
const { pool } = require('../config/database');
const { emergencyCreateSchema, emergencyStatusSchema } = require('../validators/schemas');
const { successResponse, errorResponse, parsePagination } = require('../utils/apiResponse');
const { recordAuditLog } = require('../utils/auditLogger');
const { notifyAdmins, notifyUser } = require('../utils/notifications');
const { resolvePrivateFile } = require('../middlewares/upload');
const { savePrivateUploadToDb, getUploadedFileByKey } = require('../utils/fileStorage');

async function listUserEmergency(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const status = (req.query.status || '').trim();

    const conditions = ['er.id_pengguna = ?'];
    const params = [req.user.id];
    if (status) {
      conditions.push('er.status = ?');
      params.push(status);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM laporan_darurat er ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT er.*, proc.nama AS processed_by_nama
       FROM laporan_darurat er
       LEFT JOIN pengguna proc ON proc.id = er.diproses_oleh
       ${whereClause}
       ORDER BY er.dibuat_pada DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return successResponse(res, {
      message: 'Daftar laporan emergency Anda berhasil diambil.',
      data: rows,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

async function createEmergency(req, res, next) {
  try {
    const parsed = emergencyCreateSchema.parse(req.body);
    const fotoPath = req.file ? await savePrivateUploadToDb(req.file, 'emergency', req.user.id) : null;

    const [result] = await pool.execute(
      `INSERT INTO laporan_darurat (id_pengguna, jenis_kejadian, judul, lokasi, deskripsi, foto, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Baru')`,
      [req.user.id, parsed.jenis_kejadian, parsed.judul, parsed.lokasi, parsed.deskripsi, fotoPath]
    );

    const [rows] = await pool.execute('SELECT * FROM laporan_darurat WHERE id = ? LIMIT 1', [result.insertId]);

    await notifyAdmins({
      type: 'new_emergency',
      title: 'DARURAT: Laporan Emergensi baru',
      message: `${req.user.nama} mengirim laporan: ${parsed.judul}.`,
      link: `/admin/emergency?reportId=${result.insertId}`,
      entityType: 'emergency_report',
      entityId: result.insertId,
    });

    return successResponse(res, {
      statusCode: 201,
      message: 'Laporan emergency berhasil dikirim kepada aparat desa.',
      data: rows[0],
    });
  } catch (err) {
    next(err);
  }
}

async function getEmergencyDetail(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [rows] = await pool.execute(
      `SELECT er.*, u.nama AS pelapor_nama, u.nik AS pelapor_nik, u.no_hp AS pelapor_no_hp,
              proc.nama AS processed_by_nama
       FROM laporan_darurat er
       JOIN pengguna u ON u.id = er.id_pengguna
       LEFT JOIN pengguna proc ON proc.id = er.diproses_oleh
       WHERE er.id = ? LIMIT 1`,
      [id]
    );
    if (rows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Laporan emergency tidak ditemukan.' });
    }
    const item = rows[0];
    if (req.user.role !== 'admin' && item.id_pengguna !== req.user.id) {
      return errorResponse(res, { statusCode: 403, message: 'Anda tidak berhak mengakses laporan ini.' });
    }

    return successResponse(res, { message: 'Detail laporan emergency berhasil diambil.', data: item });
  } catch (err) {
    next(err);
  }
}

async function getEmergencyFoto(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [rows] = await pool.execute('SELECT id_pengguna, foto FROM laporan_darurat WHERE id = ? LIMIT 1', [id]);
    if (rows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Laporan tidak ditemukan.' });
    }
    if (req.user.role !== 'admin' && rows[0].id_pengguna !== req.user.id) {
      return errorResponse(res, { statusCode: 403, message: 'Akses ditolak.' });
    }
    const dbFile = await getUploadedFileByKey(rows[0].foto, 'privat');
    if (dbFile) {
      return res.type(dbFile.tipe_mime || 'application/octet-stream').send(dbFile.data_file);
    }
    const fullPath = resolvePrivateFile(rows[0].foto);
    if (!fullPath || !fs.existsSync(fullPath)) {
      return errorResponse(res, { statusCode: 404, message: 'Foto tidak tersedia.' });
    }
    return res.sendFile(fullPath);
  } catch (err) {
    next(err);
  }
}

async function adminListEmergency(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const status = (req.query.status || '').trim();
    const search = (req.query.search || '').trim();

    const conditions = [];
    const params = [];

    if (status) {
      conditions.push('er.status = ?');
      params.push(status);
    }
    if (search) {
      conditions.push('(er.judul LIKE ? OR er.lokasi LIKE ? OR u.nama LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM laporan_darurat er JOIN pengguna u ON u.id = er.id_pengguna ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT er.*, u.nama AS pelapor_nama, u.nik AS pelapor_nik, u.no_hp AS pelapor_no_hp,
              proc.nama AS processed_by_nama
       FROM laporan_darurat er
       JOIN pengguna u ON u.id = er.id_pengguna
       LEFT JOIN pengguna proc ON proc.id = er.diproses_oleh
       ${whereClause}
       ORDER BY er.dibuat_pada DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return successResponse(res, {
      message: 'Daftar laporan emergency berhasil diambil.',
      data: rows,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

async function adminUpdateEmergencyStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const parsed = emergencyStatusSchema.parse(req.body);

    const [existing] = await pool.execute('SELECT id, id_pengguna, judul, status FROM laporan_darurat WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Laporan emergency tidak ditemukan.' });
    }

    await pool.execute(
      `UPDATE laporan_darurat SET status = ?, catatan_admin = ?, diproses_oleh = ? WHERE id = ?`,
      [parsed.status, parsed.catatan_admin || null, req.user.id, id]
    );

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'UPDATE_EMERGENCY_STATUS',
      tabelTerkait: 'laporan_darurat',
      recordId: id,
      deskripsi: `Admin memperbarui status emergency "${existing[0].judul}" menjadi ${parsed.status}.`,
    });

    if (parsed.status === 'Selesai' && existing[0].status !== 'Selesai') {
      await notifyUser({
        userId: existing[0].id_pengguna,
        type: 'emergency_completed',
        title: 'Laporan Emergensi selesai ditindaklanjuti',
        message: `Laporan "${existing[0].judul}" telah selesai ditindaklanjuti aparat desa.`,
        link: `/user/emergency?reportId=${id}`,
        entityType: 'emergency_report',
        entityId: id,
      });
    }

    const [updated] = await pool.execute('SELECT * FROM laporan_darurat WHERE id = ? LIMIT 1', [id]);
    return successResponse(res, {
      message: 'Status laporan emergency berhasil diperbarui.',
      data: updated[0],
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listUserEmergency,
  createEmergency,
  getEmergencyDetail,
  getEmergencyFoto,
  adminListEmergency,
  adminUpdateEmergencyStatus,
};

