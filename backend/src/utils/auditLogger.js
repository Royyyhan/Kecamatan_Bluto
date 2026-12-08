const { pool } = require('../config/database');

async function recordAuditLog({ userId, aktivitas, tabelTerkait, recordId = null, deskripsi }) {
  try {
    await pool.execute(
      `INSERT INTO audit_logs (user_id, aktivitas, tabel_terkait, record_id, deskripsi)
       VALUES (?, ?, ?, ?, ?)`,
      [userId || null, aktivitas, tabelTerkait, recordId, deskripsi]
    );
  } catch (err) {
    console.error('[AuditLog] Gagal mencatat audit log:', err.message);
  }
}

module.exports = { recordAuditLog };

