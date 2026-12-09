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
  visibility = 'public',
  folder,
  originalName,
  mimeType,
  fileData,
  createdBy = null,
}) {
  const resolvedMime = mimeType || inferMimeType(originalName || storageKey);
  await pool.execute(
    `INSERT INTO uploaded_files
      (storage_key, visibility, folder, original_name, mime_type, file_size, file_data, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       visibility = VALUES(visibility),
       folder = VALUES(folder),
       original_name = VALUES(original_name),
       mime_type = VALUES(mime_type),
       file_size = VALUES(file_size),
       file_data = VALUES(file_data)`,
    [
      storageKey,
      visibility,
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
    visibility: 'public',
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
    visibility: 'private',
    folder,
    originalName: file.originalname || filename,
    mimeType: file.mimetype || inferMimeType(file.originalname || filename),
    fileData: file.buffer,
    createdBy: userId,
  });
  return storageKey;
}

async function getUploadedFileByKey(storageKey, visibility = null) {
  if (!storageKey) return null;
  const params = [storageKey];
  let sql = 'SELECT id, storage_key, visibility, folder, original_name, mime_type, file_size, file_data FROM uploaded_files WHERE storage_key = ?';
  if (visibility) {
    sql += ' AND visibility = ?';
    params.push(visibility);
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

