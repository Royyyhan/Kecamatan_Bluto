const mysql = require('mysql2/promise');
const config = require('./env');

const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  timezone: '+07:00',
});

async function testDatabaseConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
    return true;
  } finally {
    conn.release();
  }
}

async function ensureNotificationsTable() {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS notifications (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      user_id BIGINT UNSIGNED NOT NULL,
      type VARCHAR(40) NOT NULL,
      title VARCHAR(150) NOT NULL,
      message VARCHAR(500) NOT NULL,
      link VARCHAR(255) NOT NULL,
      entity_type VARCHAR(40) NULL,
      entity_id BIGINT UNSIGNED NULL,
      read_at TIMESTAMP NULL DEFAULT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_notifications_user_read_created (user_id, read_at, created_at),
      CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

async function ensureSuratUrgencyColumn() {
  const [columns] = await pool.execute("SHOW COLUMNS FROM surat_applications LIKE 'urgensi'");
  if (columns.length === 0) {
    await pool.execute(
      "ALTER TABLE surat_applications ADD COLUMN urgensi VARCHAR(30) NOT NULL DEFAULT 'Tidak mendesak' AFTER status"
    );
  }
}

async function ensureSuratGeneratedDocumentColumn() {
  const [columns] = await pool.execute("SHOW COLUMNS FROM surat_applications LIKE 'generated_document_path'");
  if (columns.length === 0) {
    await pool.execute(
      'ALTER TABLE surat_applications ADD COLUMN generated_document_path VARCHAR(500) NULL AFTER document_path'
    );
  }
}

module.exports = {
  pool,
  testDatabaseConnection,
  ensureNotificationsTable,
  ensureSuratUrgencyColumn,
  ensureSuratGeneratedDocumentColumn,
};

