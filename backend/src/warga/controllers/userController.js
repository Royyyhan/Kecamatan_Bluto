const bcrypt = require('bcrypt');
const { pool } = require('../../config/database');
const {
  profileUpdateSchema,
  changePasswordSchema,
  adminUserUpdateSchema,
  adminUserStatusSchema,
} = require('../../validators/schemas');
const { successResponse, errorResponse, parsePagination } = require('../../utils/apiResponse');
const { recordAuditLog } = require('../../utils/auditLogger');

async function getProfile(req, res) {
  return successResponse(res, {
    message: 'Profil pengguna berhasil diambil.',
    data: req.user,
  });
}

async function updateProfile(req, res, next) {
  try {
    const parsed = profileUpdateSchema.parse(req.body);

    // NIK dan role tidak pernah boleh diubah oleh warga
    await pool.execute(
      `UPDATE pengguna SET nama = ?, no_hp = ?, alamat = ? WHERE id = ?`,
      [parsed.nama, parsed.no_hp, parsed.alamat, req.user.id]
    );

    const [rows] = await pool.execute(
      `SELECT id, nik, nama, no_hp, peran AS role, alamat, status, foto_profil, dibuat_pada, diperbarui_pada
       FROM pengguna WHERE id = ? LIMIT 1`,
      [req.user.id]
    );

    return successResponse(res, {
      message: 'Profil berhasil diperbarui.',
      data: rows[0],
    });
  } catch (err) {
    next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const parsed = changePasswordSchema.parse(req.body);

    const [rows] = await pool.execute(
      'SELECT kata_sandi_hash FROM pengguna WHERE id = ? LIMIT 1',
      [req.user.id]
    );
    if (rows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Pengguna tidak ditemukan.' });
    }

    const match = await bcrypt.compare(parsed.currentPassword, rows[0].kata_sandi_hash);
    if (!match) {
      return errorResponse(res, { statusCode: 400, message: 'Password lama tidak sesuai.' });
    }

    const newHash = await bcrypt.hash(parsed.newPassword, 10);
    await pool.execute('UPDATE pengguna SET kata_sandi_hash = ? WHERE id = ?', [newHash, req.user.id]);

    return successResponse(res, {
      message: 'Password berhasil diperbarui.',
      data: null,
    });
  } catch (err) {
    next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const search = (req.query.search || '').trim();
    const status = (req.query.status || '').trim();
    const role = (req.query.role || 'user').trim();

    const conditions = [];
    const params = [];

    if (role && ['user', 'admin'].includes(role)) {
      conditions.push('peran = ?');
      params.push(role);
    }

    if (status && ['active', 'inactive'].includes(status)) {
      conditions.push('status = ?');
      params.push(status);
    }

    if (search) {
      conditions.push('(nama LIKE ? OR nik LIKE ? OR no_hp LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM pengguna ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT id, nik, nama, no_hp, peran AS role, alamat, status, dibuat_pada, diperbarui_pada
       FROM pengguna ${whereClause}
       ORDER BY dibuat_pada DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return successResponse(res, {
      message: 'Daftar warga berhasil diambil.',
      data: rows,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getUserDetail(req, res, next) {
  try {
    const userId = Number(req.params.id);
    const [rows] = await pool.execute(
      `SELECT id, nik, nama, no_hp, peran AS role, alamat, status, dibuat_pada, diperbarui_pada
       FROM pengguna WHERE id = ? LIMIT 1`,
      [userId]
    );
    if (rows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Data warga tidak ditemukan.' });
    }
    return successResponse(res, { message: 'Detail warga berhasil diambil.', data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function updateUserByAdmin(req, res, next) {
  try {
    const userId = Number(req.params.id);
    const parsed = adminUserUpdateSchema.parse(req.body);

    const [existing] = await pool.execute('SELECT id, peran AS role, nama FROM pengguna WHERE id = ? LIMIT 1', [userId]);
    if (existing.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Data warga tidak ditemukan.' });
    }
    if (existing[0].role === 'admin' && req.user.id !== userId) {
      return errorResponse(res, { statusCode: 403, message: 'Tidak diizinkan mengubah akun admin lain dari menu warga.' });
    }

    await pool.execute(
      `UPDATE pengguna SET nama = ?, no_hp = ?, alamat = ?, status = COALESCE(?, status) WHERE id = ?`,
      [parsed.nama, parsed.no_hp, parsed.alamat, parsed.status || null, userId]
    );

    const [updated] = await pool.execute(
      `SELECT id, nik, nama, no_hp, peran AS role, alamat, status, dibuat_pada, diperbarui_pada
       FROM pengguna WHERE id = ? LIMIT 1`,
      [userId]
    );

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'UPDATE_USER',
      tabelTerkait: 'pengguna',
      recordId: userId,
      deskripsi: `Admin memperbarui data akun warga ID ${userId} (${parsed.nama}).`,
    });

    return successResponse(res, {
      message: 'Data warga berhasil diperbarui.',
      data: updated[0],
    });
  } catch (err) {
    next(err);
  }
}

async function updateUserStatus(req, res, next) {
  try {
    const userId = Number(req.params.id);
    const parsed = adminUserStatusSchema.parse(req.body);

    if (userId === req.user.id) {
      return errorResponse(res, { statusCode: 400, message: 'Anda tidak dapat menonaktifkan akun sendiri.' });
    }

    const [existing] = await pool.execute('SELECT id, peran AS role, nama FROM pengguna WHERE id = ? LIMIT 1', [userId]);
    if (existing.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Akun warga tidak ditemukan.' });
    }
    if (existing[0].role === 'admin') {
      return errorResponse(res, { statusCode: 403, message: 'Status akun admin tidak dapat diubah lewat manajemen warga.' });
    }

    await pool.execute('UPDATE pengguna SET status = ? WHERE id = ?', [parsed.status, userId]);

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'UPDATE_USER_STATUS',
      tabelTerkait: 'pengguna',
      recordId: userId,
      deskripsi: `Admin mengubah status akun warga ${existing[0].nama} menjadi ${parsed.status}.`,
    });

    return successResponse(res, {
      message: `Status akun berhasil diubah menjadi ${parsed.status}.`,
      data: { id: userId, status: parsed.status },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  listUsers,
  getUserDetail,
  updateUserByAdmin,
  updateUserStatus,
};

