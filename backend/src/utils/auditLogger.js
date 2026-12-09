const { pool } = require('../config/database');

async function recordAuditLog({ userId, aktivitas, tabelTerkait, recordId = null, deskripsi }) {
  try {
    await pool.execute(
      `INSERT INTO log_audit (id_pengguna, aktivitas, tabel_terkait, id_rekaman, deskripsi)
       VALUES (?, ?, ?, ?, ?)`,
      [userId || null, aktivitas, tabelTerkait, recordId, deskripsi]
    );
  } catch (err) {
    console.error('[AuditLog] Gagal mencatat audit log:', err.message);
  }
}

module.exports = { recordAuditLog };

