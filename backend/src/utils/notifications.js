const { pool } = require('../config/database');

function normalize(values) {
  return [
    values.type,
    String(values.title || '').slice(0, 150),
    String(values.message || '').slice(0, 500),
    String(values.link || '/').slice(0, 255),
    values.entityType || null,
    values.entityId || null,
  ];
}

async function notifyAdmins({ type, title, message, link, entityType = null, entityId = null }) {
  try {
    await pool.execute(
      `INSERT INTO notifikasi (id_pengguna, tipe, judul, pesan, tautan, tipe_entitas, id_entitas)
       SELECT id, ?, ?, ?, ?, ?, ? FROM pengguna WHERE peran = 'admin' AND status = 'active'`,
      normalize({ type, title, message, link, entityType, entityId })
    );
  } catch (err) {
    console.error('[Notification] Gagal memberi tahu aparatur:', err.message);
  }
}

async function notifyUser({ userId, type, title, message, link, entityType = null, entityId = null }) {
  try {
    await pool.execute(
      `INSERT INTO notifikasi (id_pengguna, tipe, judul, pesan, tautan, tipe_entitas, id_entitas)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, ...normalize({ type, title, message, link, entityType, entityId })]
    );
  } catch (err) {
    console.error('[Notification] Gagal memberi tahu warga:', err.message);
  }
}

module.exports = { notifyAdmins, notifyUser };
