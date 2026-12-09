const { pool } = require('../config/database');
const { successResponse, errorResponse, parsePagination } = require('../utils/apiResponse');

async function listNotifications(req, res, next) {
  try {
    const { limit, offset } = parsePagination({ ...req.query, limit: req.query.limit || 12 });
    const [rows] = await pool.execute(
      `SELECT id, type, title, message, link, tipe_entitas, id_entitas, dibaca_pada, dibuat_pada
       FROM notifikasi WHERE id_pengguna = ? ORDER BY dibuat_pada DESC, id DESC LIMIT ? OFFSET ?`,
      [req.user.id, limit, offset]
    );
    const [[count]] = await pool.execute(
      'SELECT COUNT(*) AS unread_count FROM notifikasi WHERE id_pengguna = ? AND dibaca_pada IS NULL',
      [req.user.id]
    );
    return successResponse(res, {
      message: 'Notifikasi berhasil diambil.',
      data: rows,
      meta: { unread_count: Number(count.unread_count || 0) },
    });
  } catch (err) {
    next(err);
  }
}

async function markNotificationRead(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [result] = await pool.execute(
      'UPDATE notifikasi SET dibaca_pada = COALESCE(dibaca_pada, CURRENT_TIMESTAMP) WHERE id = ? AND id_pengguna = ?',
      [id, req.user.id]
    );
    if (!result.affectedRows) {
      return errorResponse(res, { statusCode: 404, message: 'Notifikasi tidak ditemukan.' });
    }
    return successResponse(res, { message: 'Notifikasi ditandai sudah dibaca.', data: null });
  } catch (err) {
    next(err);
  }
}

async function markAllNotificationsRead(req, res, next) {
  try {
    await pool.execute(
      'UPDATE notifikasi SET dibaca_pada = CURRENT_TIMESTAMP WHERE id_pengguna = ? AND dibaca_pada IS NULL',
      [req.user.id]
    );
    return successResponse(res, { message: 'Semua notifikasi ditandai sudah dibaca.', data: null });
  } catch (err) {
    next(err);
  }
}

module.exports = { listNotifications, markNotificationRead, markAllNotificationsRead };
