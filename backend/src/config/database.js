const mysql = require('mysql2/promise');
const config = require('./env');
const { suratTemplateCatalog } = require('../services/suratTemplateCatalog');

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

async function ensureOfficialSuratTemplates() {
  const legacyCodes = [
    'SK-TIDAK-MAMPU', 'SK-KELAKUAN-BAIK', 'SK-DOMISILI-PERORANGAN', 'SK-DOMISILI-INSTANSI',
    'SK-IZIN-USAHA', 'SK-KEHILANGAN', 'SK-KERJA-LUAR-DAERAH', 'SK-BEDA-IDENTITAS', 'SK-KEMATIAN',
    'SK-KELAHIRAN', 'SK-PINDAH-KELUAR', 'SP-SKCK', 'SP-IZIN-TERLAMBAT', 'SP-IZIN-KERAMAIAN', 'SP-KTP', 'SURAT-PERNIKAHAN',
  ];
  await pool.execute(
    `UPDATE service_types SET is_active = 0 WHERE kode_layanan IN (${legacyCodes.map(() => '?').join(',')})`,
    legacyCodes
  );

  for (const template of suratTemplateCatalog) {
    await pool.execute(
      `INSERT INTO service_types
        (kode_layanan, nama_layanan, kategori, deskripsi, persyaratan, form_schema, estimasi_waktu, is_active)
       VALUES (?, ?, ?, ?, ?, ?, '1-3 Hari Kerja', 1)
       ON DUPLICATE KEY UPDATE
         nama_layanan = VALUES(nama_layanan), kategori = VALUES(kategori), deskripsi = VALUES(deskripsi),
         persyaratan = VALUES(persyaratan), form_schema = VALUES(form_schema), is_active = 1`,
      [template.code, template.name, template.category, template.description,
        JSON.stringify(template.requirements), JSON.stringify(template.fields)]
    );
  }
}

module.exports = {
  pool,
  testDatabaseConnection,
  ensureNotificationsTable,
  ensureSuratUrgencyColumn,
  ensureOfficialSuratTemplates,
};

