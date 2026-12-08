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
      `INSERT INTO notifications (user_id, type, title, message, link, entity_type, entity_id)
       SELECT id, ?, ?, ?, ?, ?, ? FROM users WHERE role = 'admin' AND status = 'active'`,
      normalize({ type, title, message, link, entityType, entityId })
    );
  } catch (err) {
    console.error('[Notification] Gagal memberi tahu aparatur:', err.message);
  }
}

async function notifyUser({ userId, type, title, message, link, entityType = null, entityId = null }) {
  try {
    await pool.execute(
      `INSERT INTO notifications (user_id, type, title, message, link, entity_type, entity_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, ...normalize({ type, title, message, link, entityType, entityId })]
    );
  } catch (err) {
    console.error('[Notification] Gagal memberi tahu warga:', err.message);
  }
}

module.exports = { notifyAdmins, notifyUser };
