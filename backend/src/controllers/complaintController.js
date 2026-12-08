const { pool } = require('../config/database');
const { complaintCreateSchema, complaintStatusSchema } = require('../validators/schemas');
const { successResponse, errorResponse, parsePagination } = require('../utils/apiResponse');
const { recordAuditLog } = require('../utils/auditLogger');
const { notifyAdmins, notifyUser } = require('../utils/notifications');

async function listUserComplaints(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const status = (req.query.status || '').trim();

    const conditions = ['c.user_id = ?'];
    const params = [req.user.id];
    if (status) {
      conditions.push('c.status = ?');
      params.push(status);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM complaints c ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT c.*, proc.nama AS processed_by_nama
       FROM complaints c
       LEFT JOIN users proc ON proc.id = c.processed_by
       ${whereClause}
       ORDER BY c.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return successResponse(res, {
      message: 'Daftar pengaduan Anda berhasil diambil.',
      data: rows,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

async function createComplaint(req, res, next) {
  try {
    const parsed = complaintCreateSchema.parse(req.body);
    const [result] = await pool.execute(
      `INSERT INTO complaints (user_id, judul, keterangan, status)
       VALUES (?, ?, ?, 'Baru')`,
      [req.user.id, parsed.judul, parsed.keterangan]
    );

    const [rows] = await pool.execute('SELECT * FROM complaints WHERE id = ? LIMIT 1', [result.insertId]);
    await notifyAdmins({
      type: 'new_complaint',
      title: 'E-Complain warga baru',
      message: `${req.user.nama} mengirim pengaduan: ${parsed.judul}.`,
      link: `/admin/pengaduan?complaintId=${result.insertId}`,
      entityType: 'complaint',
      entityId: result.insertId,
    });
    return successResponse(res, {
      statusCode: 201,
      message: 'Pengaduan berhasil dikirim.',
      data: rows[0],
    });
  } catch (err) {
    next(err);
  }
}

async function getComplaintDetail(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [rows] = await pool.execute(
      `SELECT c.*, u.nama AS pelapor_nama, u.nik AS pelapor_nik, u.no_hp AS pelapor_no_hp,
              proc.nama AS processed_by_nama
       FROM complaints c
       JOIN users u ON u.id = c.user_id
       LEFT JOIN users proc ON proc.id = c.processed_by
       WHERE c.id = ? LIMIT 1`,
      [id]
    );
    if (rows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Pengaduan tidak ditemukan.' });
    }
    if (req.user.role !== 'admin' && rows[0].user_id !== req.user.id) {
      return errorResponse(res, { statusCode: 403, message: 'Anda tidak berhak mengakses pengaduan ini.' });
    }
    return successResponse(res, { message: 'Detail pengaduan berhasil diambil.', data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function adminListComplaints(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const status = (req.query.status || '').trim();
    const search = (req.query.search || '').trim();

    const conditions = [];
    const params = [];

    if (status) {
      conditions.push('c.status = ?');
      params.push(status);
    }
    if (search) {
      conditions.push('(c.judul LIKE ? OR c.keterangan LIKE ? OR u.nama LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM complaints c JOIN users u ON u.id = c.user_id ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT c.*, u.nama AS pelapor_nama, u.nik AS pelapor_nik, u.no_hp AS pelapor_no_hp,
              proc.nama AS processed_by_nama
       FROM complaints c
       JOIN users u ON u.id = c.user_id
       LEFT JOIN users proc ON proc.id = c.processed_by
       ${whereClause}
       ORDER BY c.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return successResponse(res, {
      message: 'Daftar pengaduan masyarakat berhasil diambil.',
      data: rows,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

async function adminUpdateComplaintStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const parsed = complaintStatusSchema.parse(req.body);

    const [existing] = await pool.execute('SELECT id, user_id, judul, status FROM complaints WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Pengaduan tidak ditemukan.' });
    }

    await pool.execute(
      `UPDATE complaints SET status = ?, tanggapan_admin = ?, processed_by = ? WHERE id = ?`,
      [parsed.status, parsed.tanggapan_admin || null, req.user.id, id]
    );

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'UPDATE_COMPLAINT_STATUS',
      tabelTerkait: 'complaints',
      recordId: id,
      deskripsi: `Admin menindaklanjuti pengaduan "${existing[0].judul}" dengan status ${parsed.status}.`,
    });

    if (parsed.status === 'Selesai' && existing[0].status !== 'Selesai') {
      await notifyUser({
        userId: existing[0].user_id,
        type: 'complaint_completed',
        title: 'E-Complain selesai ditindaklanjuti',
        message: `Pengaduan "${existing[0].judul}" telah selesai ditindaklanjuti aparat desa.`,
        link: `/user/e-complain?complaintId=${id}`,
        entityType: 'complaint',
        entityId: id,
      });
    }

    const [updated] = await pool.execute('SELECT * FROM complaints WHERE id = ? LIMIT 1', [id]);
    return successResponse(res, {
      message: 'Status dan tanggapan pengaduan berhasil diperbarui.',
      data: updated[0],
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listUserComplaints,
  createComplaint,
  getComplaintDetail,
  adminListComplaints,
  adminUpdateComplaintStatus,
};

