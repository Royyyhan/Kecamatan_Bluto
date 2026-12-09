const crypto = require('crypto');
const path = require('path');
const { pool } = require('../config/database');

const MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml',
};

function inferMimeType(fileName, fallback = 'application/octet-stream') {
  const ext = path.extname(fileName || '').toLowerCase();
  return MIME_BY_EXT[ext] || fallback;
}

function generateStoredFilename(originalName) {
  const ext = path.extname(originalName || '').toLowerCase();
  const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.pdf', '.svg'].includes(ext) ? ext : '';
  const randomId = crypto.randomBytes(12).toString('hex');
  return `${Date.now()}-${randomId}${safeExt}`;
}

async function upsertUploadedFile({
  storageKey,
  visibilitas = 'publik',
  folder,
  originalName,
  mimeType,
  fileData,
  createdBy = null,
}) {
  const resolvedMime = mimeType || inferMimeType(originalName || storageKey);
  await pool.execute(
    `INSERT INTO file_unggahan
      (kunci_penyimpanan, visibilitas, folder, nama_asli, tipe_mime, ukuran_file, data_file, dibuat_oleh)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       visibilitas = VALUES(visibilitas),
       folder = VALUES(folder),
       nama_asli = VALUES(nama_asli),
       tipe_mime = VALUES(tipe_mime),
       ukuran_file = VALUES(ukuran_file),
       data_file = VALUES(data_file)`,
    [
      storageKey,
      visibilitas,
      folder,
      originalName || path.basename(storageKey),
      resolvedMime,
      fileData.length,
      fileData,
      createdBy,
    ]
  );
  return storageKey;
}

async function savePublicUploadToDb(file, folder, userId = null) {
  if (!file) return null;
  const filename = file.filename || generateStoredFilename(file.originalname);
  const storageKey = `/uploads/public/${folder}/${filename}`;
  await upsertUploadedFile({
    storageKey,
    visibilitas: 'publik',
    folder,
    originalName: file.originalname || filename,
    mimeType: file.mimetype || inferMimeType(file.originalname || filename),
    fileData: file.buffer,
    createdBy: userId,
  });
  return storageKey;
}

async function savePrivateUploadToDb(file, folder, userId = null) {
  if (!file) return null;
  const filename = file.filename || generateStoredFilename(file.originalname);
  const storageKey = `${folder}/${filename}`;
  await upsertUploadedFile({
    storageKey,
    visibilitas: 'privat',
    folder,
    originalName: file.originalname || filename,
    mimeType: file.mimetype || inferMimeType(file.originalname || filename),
    fileData: file.buffer,
    createdBy: userId,
  });
  return storageKey;
}

async function getUploadedFileByKey(storageKey, visibilitas = null) {
  if (!storageKey) return null;
  const params = [storageKey];
  let sql = 'SELECT id, kunci_penyimpanan, visibilitas, folder, nama_asli, tipe_mime, ukuran_file, data_file FROM file_unggahan WHERE kunci_penyimpanan = ?';
  if (visibilitas) {
    sql += ' AND visibilitas = ?';
    params.push(visibilitas);
  }
  sql += ' LIMIT 1';
  const [rows] = await pool.execute(sql, params);
  return rows[0] || null;
}

module.exports = {
  inferMimeType,
  generateStoredFilename,
  upsertUploadedFile,
  savePublicUploadToDb,
  savePrivateUploadToDb,
  getUploadedFileByKey,
};

