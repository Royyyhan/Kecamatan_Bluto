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
    CREATE TABLE IF NOT EXISTS notifikasi (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      id_pengguna BIGINT UNSIGNED NOT NULL,
      tipe VARCHAR(40) NOT NULL,
      judul VARCHAR(150) NOT NULL,
      pesan VARCHAR(500) NOT NULL,
      tautan VARCHAR(255) NOT NULL,
      tipe_entitas VARCHAR(40) NULL,
      id_entitas BIGINT UNSIGNED NULL,
      dibaca_pada TIMESTAMP NULL DEFAULT NULL,
      dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_notifications_user_read_created (id_pengguna, dibaca_pada, dibuat_pada),
      CONSTRAINT fk_notifications_user FOREIGN KEY (id_pengguna) REFERENCES pengguna (id)
        ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

async function ensureSuratUrgencyColumn() {
  const [columns] = await pool.execute("SHOW COLUMNS FROM pengajuan_surat LIKE 'urgensi'");
  if (columns.length === 0) {
    await pool.execute(
      "ALTER TABLE pengajuan_surat ADD COLUMN urgensi VARCHAR(30) NOT NULL DEFAULT 'Tidak mendesak' AFTER status"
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
    `UPDATE jenis_layanan SET aktif = 0 WHERE kode_layanan IN (${legacyCodes.map(() => '?').join(',')})`,
    legacyCodes
  );

  for (const template of suratTemplateCatalog) {
    await pool.execute(
      `INSERT INTO jenis_layanan
        (kode_layanan, nama_layanan, kategori, deskripsi, persyaratan, skema_formulir, estimasi_waktu, aktif)
       VALUES (?, ?, ?, ?, ?, ?, '1-3 Hari Kerja', 1)
       ON DUPLICATE KEY UPDATE
         nama_layanan = VALUES(nama_layanan), kategori = VALUES(kategori), deskripsi = VALUES(deskripsi),
         persyaratan = VALUES(persyaratan), skema_formulir = VALUES(skema_formulir), aktif = 1`,
      [template.code, template.name, template.category, template.description,
        JSON.stringify(template.requirements), JSON.stringify(template.fields)]
    );
  }
}

async function ensureSuratDocumentBlobsTable() {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS dokumen_pengajuan_surat (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      id_pengajuan BIGINT UNSIGNED NOT NULL,
      nama_asli VARCHAR(255) NOT NULL,
      tipe_mime VARCHAR(120) NOT NULL DEFAULT 'application/pdf',
      ukuran_file BIGINT UNSIGNED NOT NULL,
      data_file LONGBLOB NOT NULL,
      adalah_draf TINYINT(1) NOT NULL DEFAULT 0,
      dibuat_oleh BIGINT UNSIGNED NULL,
      dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_surat_document_application (id_pengajuan),
      CONSTRAINT fk_surat_document_application FOREIGN KEY (id_pengajuan)
        REFERENCES pengajuan_surat (id) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

async function migrateSuratDocumentsToDatabase() {
  const [applications] = await pool.query(
    'SELECT id, daftar_dokumen FROM pengajuan_surat WHERE daftar_dokumen IS NOT NULL AND daftar_dokumen <> ? ',
    ['']
  );
  let migratedCount = 0;

  for (const application of applications) {
    let documents;
    try {
      documents = Array.isArray(application.daftar_dokumen)
        ? application.daftar_dokumen
        : JSON.parse(String(application.daftar_dokumen));
    } catch {
      documents = [{ path: String(application.daftar_dokumen) }];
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
        `INSERT INTO dokumen_pengajuan_surat
          (id_pengajuan, nama_asli, tipe_mime, ukuran_file, data_file, adalah_draf, dibuat_oleh)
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
      await pool.execute('UPDATE pengajuan_surat SET daftar_dokumen = ? WHERE id = ?', [JSON.stringify(updatedDocuments), application.id]);
      for (const sourcePath of sourceFilesToRemove) {
        await fs.promises.unlink(sourcePath).catch(() => {});
      }
    }
  }

  if (migratedCount) console.log(`[Database] ${migratedCount} dokumen hasil surat dipindahkan ke database.`);
}

async function ensureUploadedFilesTable() {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS file_unggahan (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      kunci_penyimpanan VARCHAR(255) NOT NULL,
      visibilitas ENUM('publik', 'privat') NOT NULL DEFAULT 'publik',
      folder VARCHAR(60) NOT NULL,
      nama_asli VARCHAR(255) NOT NULL,
      tipe_mime VARCHAR(120) NOT NULL,
      ukuran_file BIGINT UNSIGNED NOT NULL,
      data_file LONGBLOB NOT NULL,
      dibuat_oleh BIGINT UNSIGNED NULL,
      dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_uploaded_files_storage_key (kunci_penyimpanan),
      KEY idx_uploaded_files_visibility_folder (visibilitas, folder)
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

  // 1. Migrasi daftar_lampiran di pengajuan_surat ke dokumen_pengajuan_surat
  const [applications] = await pool.query(
    'SELECT id, id_pengguna, daftar_lampiran FROM pengajuan_surat WHERE daftar_lampiran IS NOT NULL AND daftar_lampiran <> ?',
    ['']
  );

  for (const application of applications) {
    let attachments;
    try {
      const parsed = Array.isArray(application.daftar_lampiran)
        ? application.daftar_lampiran
        : JSON.parse(String(application.daftar_lampiran));
      attachments = Array.isArray(parsed) ? parsed : [{ path: String(application.daftar_lampiran) }];
    } catch {
      attachments = [{ path: String(application.daftar_lampiran) }];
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
        `INSERT INTO dokumen_pengajuan_surat
          (id_pengajuan, nama_asli, tipe_mime, ukuran_file, data_file, adalah_draf, dibuat_oleh)
         VALUES (?, ?, ?, ?, ?, 0, ?)`,
        [application.id, originalName, mimeType, content.length, content, application.id_pengguna || null]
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
        'UPDATE pengajuan_surat SET daftar_lampiran = ? WHERE id = ?',
        [JSON.stringify(updatedAttachments), application.id]
      );
      for (const filePath of filesToRemove) {
        await fs.promises.unlink(filePath).catch(() => {});
      }
    }
  }

  // 2. Migrasi foto laporan_darurat ke file_unggahan
  const [emergencyRows] = await pool.query(
    'SELECT id, id_pengguna, foto FROM laporan_darurat WHERE foto IS NOT NULL AND foto <> ?',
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
      `INSERT INTO file_unggahan
        (kunci_penyimpanan, visibilitas, folder, nama_asli, tipe_mime, ukuran_file, data_file, dibuat_oleh)
       VALUES (?, 'privat', 'emergency', ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         nama_asli = VALUES(nama_asli),
         tipe_mime = VALUES(tipe_mime),
         ukuran_file = VALUES(ukuran_file),
         data_file = VALUES(data_file)`,
      [storageKey, originalName, mimeType, content.length, content, row.id_pengguna || null]
    );
    await fs.promises.unlink(sourcePath).catch(() => {});
    emergencyMigrated += 1;
  }

  // 3. Migrasi semua file di uploads/public ke file_unggahan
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
      `INSERT INTO file_unggahan
        (kunci_penyimpanan, visibilitas, folder, nama_asli, tipe_mime, ukuran_file, data_file, dibuat_oleh)
       VALUES (?, 'publik', ?, ?, ?, ?, ?, NULL)
       ON DUPLICATE KEY UPDATE
         nama_asli = VALUES(nama_asli),
         tipe_mime = VALUES(tipe_mime),
         ukuran_file = VALUES(ukuran_file),
         data_file = VALUES(data_file)`,
      [storageKey, folder, originalName, mimeType, content.length, content]
    );
    await fs.promises.unlink(fullPath).catch(() => {});
    publicMigrated += 1;
  }

  // 4. Migrasi sisa file di uploads/private (jika ada) ke file_unggahan agar folder uploads bersih
  const privateRoot = path.join(UPLOADS_ROOT, 'private');
  const privateFiles = await listFilesRecursively(privateRoot);
  for (const fullPath of privateFiles) {
    const relPath = path.relative(privateRoot, fullPath).split(path.sep).join('/');
    const folder = relPath.includes('/') ? relPath.split('/')[0] : 'private';
    const originalName = path.basename(fullPath);
    const mimeType = inferMimeFromPath(originalName);
    const content = await fs.promises.readFile(fullPath);

    await pool.execute(
      `INSERT INTO file_unggahan
        (kunci_penyimpanan, visibilitas, folder, nama_asli, tipe_mime, ukuran_file, data_file, dibuat_oleh)
       VALUES (?, 'privat', ?, ?, ?, ?, ?, NULL)
       ON DUPLICATE KEY UPDATE
         nama_asli = VALUES(nama_asli),
         tipe_mime = VALUES(tipe_mime),
         ukuran_file = VALUES(ukuran_file),
         data_file = VALUES(data_file)`,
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

