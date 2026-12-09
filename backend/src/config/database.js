const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const config = require('./env');
const { suratTemplateCatalog } = require('../services/suratTemplateCatalog');
const { UPLOADS_ROOT, resolvePrivateFile } = require('../middlewares/upload');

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

async function ensureSuratDocumentBlobsTable() {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS surat_application_documents (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      application_id BIGINT UNSIGNED NOT NULL,
      original_name VARCHAR(255) NOT NULL,
      mime_type VARCHAR(120) NOT NULL DEFAULT 'application/pdf',
      file_size BIGINT UNSIGNED NOT NULL,
      file_data LONGBLOB NOT NULL,
      is_draft TINYINT(1) NOT NULL DEFAULT 0,
      created_by BIGINT UNSIGNED NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_surat_document_application (application_id),
      CONSTRAINT fk_surat_document_application FOREIGN KEY (application_id)
        REFERENCES surat_applications (id) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

async function migrateSuratDocumentsToDatabase() {
  const [applications] = await pool.query(
    'SELECT id, document_path FROM surat_applications WHERE document_path IS NOT NULL AND document_path <> ? ',
    ['']
  );
  let migratedCount = 0;

  for (const application of applications) {
    let documents;
    try {
      documents = Array.isArray(application.document_path)
        ? application.document_path
        : JSON.parse(String(application.document_path));
    } catch {
      documents = [{ path: String(application.document_path) }];
    }
    if (!Array.isArray(documents)) documents = [];
    let changed = false;
    const updatedDocuments = [];
    const sourceFilesToRemove = [];

    for (const value of documents) {
      const document = typeof value === 'string'
        ? { path: value, originalName: path.basename(value) }
        : value;
      if (!document || (document.storage === 'database' && document.blob_id)) {
        if (document) updatedDocuments.push(document);
        continue;
      }

      const sourcePath = resolvePrivateFile(document.path);
      if (!sourcePath || !fs.existsSync(sourcePath)) {
        const name = String(document.originalName || document.path || '');
        if (document.draft || /^Draft[-_]/i.test(path.basename(name))) {
          changed = true;
          continue;
        }
        updatedDocuments.push(document);
        continue;
      }

      const content = await fs.promises.readFile(sourcePath);
      const extension = path.extname(document.originalName || sourcePath).toLowerCase();
      const mimeType = extension === '.pdf' ? 'application/pdf'
        : extension === '.png' ? 'image/png'
          : ['.jpg', '.jpeg'].includes(extension) ? 'image/jpeg'
            : extension === '.webp' ? 'image/webp' : 'application/octet-stream';
      const originalName = document.originalName || path.basename(sourcePath);
      const [insert] = await pool.execute(
        `INSERT INTO surat_application_documents
          (application_id, original_name, mime_type, file_size, file_data, is_draft, created_by)
         VALUES (?, ?, ?, ?, ?, ?, NULL)`,
        [application.id, originalName, mimeType, content.length, content, document.draft ? 1 : 0]
      );
      updatedDocuments.push({
        ...document,
        path: null,
        storage: 'database',
        blob_id: insert.insertId,
        originalName,
        size: content.length,
        mimeType,
      });
      sourceFilesToRemove.push(sourcePath);
      changed = true;
      migratedCount += 1;
    }

    if (changed) {
      await pool.execute('UPDATE surat_applications SET document_path = ? WHERE id = ?', [JSON.stringify(updatedDocuments), application.id]);
      for (const sourcePath of sourceFilesToRemove) {
        await fs.promises.unlink(sourcePath).catch(() => {});
      }
    }
  }

  if (migratedCount) console.log(`[Database] ${migratedCount} dokumen hasil surat dipindahkan ke database.`);
}

async function ensureUploadedFilesTable() {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS uploaded_files (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      storage_key VARCHAR(255) NOT NULL,
      visibility ENUM('public', 'private') NOT NULL DEFAULT 'public',
      folder VARCHAR(60) NOT NULL,
      original_name VARCHAR(255) NOT NULL,
      mime_type VARCHAR(120) NOT NULL,
      file_size BIGINT UNSIGNED NOT NULL,
      file_data LONGBLOB NOT NULL,
      created_by BIGINT UNSIGNED NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_uploaded_files_storage_key (storage_key),
      KEY idx_uploaded_files_visibility_folder (visibility, folder)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

function inferMimeFromPath(filePath) {
  const ext = path.extname(filePath || '').toLowerCase();
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.svg') return 'image/svg+xml';
  return 'application/octet-stream';
}

async function listFilesRecursively(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFilesRecursively(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

async function migrateUploadsFolderToDatabase() {
  let lampiranMigrated = 0;
  let emergencyMigrated = 0;
  let publicMigrated = 0;
  let leftoverPrivateMigrated = 0;

  // 1. Migrasi lampiran_path di surat_applications ke surat_application_documents
  const [applications] = await pool.query(
    'SELECT id, user_id, lampiran_path FROM surat_applications WHERE lampiran_path IS NOT NULL AND lampiran_path <> ?',
    ['']
  );

  for (const application of applications) {
    let attachments;
    try {
      const parsed = Array.isArray(application.lampiran_path)
        ? application.lampiran_path
        : JSON.parse(String(application.lampiran_path));
      attachments = Array.isArray(parsed) ? parsed : [{ path: String(application.lampiran_path) }];
    } catch {
      attachments = [{ path: String(application.lampiran_path) }];
    }

    let changed = false;
    const updatedAttachments = [];
    const filesToRemove = [];

    for (const value of attachments) {
      const item = typeof value === 'string'
        ? { path: value, originalName: path.basename(value) }
        : value;
      if (!item || (item.storage === 'database' && item.blob_id)) {
        if (item) updatedAttachments.push(item);
        continue;
      }

      const sourcePath = resolvePrivateFile(item.path);
      if (!sourcePath || !fs.existsSync(sourcePath)) {
        updatedAttachments.push(item);
        continue;
      }

      const content = await fs.promises.readFile(sourcePath);
      const originalName = item.originalName || path.basename(sourcePath);
      const mimeType = item.mimeType || inferMimeFromPath(originalName);
      const [insert] = await pool.execute(
        `INSERT INTO surat_application_documents
          (application_id, original_name, mime_type, file_size, file_data, is_draft, created_by)
         VALUES (?, ?, ?, ?, ?, 0, ?)`,
        [application.id, originalName, mimeType, content.length, content, application.user_id || null]
      );
      updatedAttachments.push({
        ...item,
        path: null,
        storage: 'database',
        blob_id: insert.insertId,
        originalName,
        size: content.length,
        mimeType,
      });
      filesToRemove.push(sourcePath);
      changed = true;
      lampiranMigrated += 1;
    }

    if (changed) {
      await pool.execute(
        'UPDATE surat_applications SET lampiran_path = ? WHERE id = ?',
        [JSON.stringify(updatedAttachments), application.id]
      );
      for (const filePath of filesToRemove) {
        await fs.promises.unlink(filePath).catch(() => {});
      }
    }
  }

  // 2. Migrasi foto emergency_reports ke uploaded_files
  const [emergencyRows] = await pool.query(
    'SELECT id, user_id, foto FROM emergency_reports WHERE foto IS NOT NULL AND foto <> ?',
    ['']
  );

  for (const row of emergencyRows) {
    const sourcePath = resolvePrivateFile(row.foto);
    if (!sourcePath || !fs.existsSync(sourcePath)) continue;

    const content = await fs.promises.readFile(sourcePath);
    const storageKey = row.foto.replace(/^\/+/, '');
    const originalName = path.basename(sourcePath);
    const mimeType = inferMimeFromPath(originalName);
    await pool.execute(
      `INSERT INTO uploaded_files
        (storage_key, visibility, folder, original_name, mime_type, file_size, file_data, created_by)
       VALUES (?, 'private', 'emergency', ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         original_name = VALUES(original_name),
         mime_type = VALUES(mime_type),
         file_size = VALUES(file_size),
         file_data = VALUES(file_data)`,
      [storageKey, originalName, mimeType, content.length, content, row.user_id || null]
    );
    await fs.promises.unlink(sourcePath).catch(() => {});
    emergencyMigrated += 1;
  }

  // 3. Migrasi semua file di uploads/public ke uploaded_files
  const publicRoot = path.join(UPLOADS_ROOT, 'public');
  const publicFiles = await listFilesRecursively(publicRoot);
  for (const fullPath of publicFiles) {
    const relPath = path.relative(publicRoot, fullPath).split(path.sep).join('/');
    const storageKey = `/uploads/public/${relPath}`;
    const folder = relPath.includes('/') ? relPath.split('/')[0] : 'public';
    const originalName = path.basename(fullPath);
    const mimeType = inferMimeFromPath(originalName);
    const content = await fs.promises.readFile(fullPath);

    await pool.execute(
      `INSERT INTO uploaded_files
        (storage_key, visibility, folder, original_name, mime_type, file_size, file_data, created_by)
       VALUES (?, 'public', ?, ?, ?, ?, ?, NULL)
       ON DUPLICATE KEY UPDATE
         original_name = VALUES(original_name),
         mime_type = VALUES(mime_type),
         file_size = VALUES(file_size),
         file_data = VALUES(file_data)`,
      [storageKey, folder, originalName, mimeType, content.length, content]
    );
    await fs.promises.unlink(fullPath).catch(() => {});
    publicMigrated += 1;
  }

  // 4. Migrasi sisa file di uploads/private (jika ada) ke uploaded_files agar folder uploads bersih
  const privateRoot = path.join(UPLOADS_ROOT, 'private');
  const privateFiles = await listFilesRecursively(privateRoot);
  for (const fullPath of privateFiles) {
    const relPath = path.relative(privateRoot, fullPath).split(path.sep).join('/');
    const folder = relPath.includes('/') ? relPath.split('/')[0] : 'private';
    const originalName = path.basename(fullPath);
    const mimeType = inferMimeFromPath(originalName);
    const content = await fs.promises.readFile(fullPath);

    await pool.execute(
      `INSERT INTO uploaded_files
        (storage_key, visibility, folder, original_name, mime_type, file_size, file_data, created_by)
       VALUES (?, 'private', ?, ?, ?, ?, ?, NULL)
       ON DUPLICATE KEY UPDATE
         original_name = VALUES(original_name),
         mime_type = VALUES(mime_type),
         file_size = VALUES(file_size),
         file_data = VALUES(file_data)`,
      [relPath, folder, originalName, mimeType, content.length, content]
    );
    await fs.promises.unlink(fullPath).catch(() => {});
    leftoverPrivateMigrated += 1;
  }

  if (lampiranMigrated || emergencyMigrated || publicMigrated || leftoverPrivateMigrated) {
    console.log(
      `[Database] Migrasi folder uploads selesai: ${lampiranMigrated} lampiran surat, ${emergencyMigrated} foto emergency, ${publicMigrated} aset publik, ${leftoverPrivateMigrated} file privat lainnya.`
    );
  }
}

module.exports = {
  pool,
  testDatabaseConnection,
  ensureNotificationsTable,
  ensureSuratUrgencyColumn,
  ensureOfficialSuratTemplates,
  ensureSuratDocumentBlobsTable,
  migrateSuratDocumentsToDatabase,
  ensureUploadedFilesTable,
  migrateUploadsFolderToDatabase,
};

