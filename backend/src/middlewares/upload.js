const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');

const DIRECTORIES = {
  public: path.join(UPLOADS_ROOT, 'public'),
  produk: path.join(UPLOADS_ROOT, 'public', 'produk'),
  postingan: path.join(UPLOADS_ROOT, 'public', 'postingan'),
  gallery: path.join(UPLOADS_ROOT, 'public', 'gallery'),
  village: path.join(UPLOADS_ROOT, 'public', 'village'),
  avatars: path.join(UPLOADS_ROOT, 'private', 'avatars'),
  emergency: path.join(UPLOADS_ROOT, 'private', 'emergency'),
  suratLampiran: path.join(UPLOADS_ROOT, 'private', 'surat_lampiran'),
  suratHasil: path.join(UPLOADS_ROOT, 'private', 'surat_hasil'),
};

for (const dir of Object.values(DIRECTORIES)) {
  fs.mkdirSync(dir, { recursive: true });
}

const IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const DOC_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

function makeStorage(targetDir) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(targetDir, { recursive: true });
      cb(null, targetDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'].includes(ext) ? ext : '';
      const randomId = crypto.randomBytes(12).toString('hex');
      cb(null, `${Date.now()}-${randomId}${safeExt}`);
    },
  });
}

function createUploader({ dir, allowedMimes, maxSizeMb = 5, memoryStorage = true }) {
  return multer({
    storage: memoryStorage ? multer.memoryStorage() : makeStorage(dir),
    limits: {
      fileSize: maxSizeMb * 1024 * 1024,
    },
    fileFilter: (_req, file, cb) => {
      if (!allowedMimes.has(file.mimetype)) {
        const err = new Error('Format file tidak didukung. Gunakan JPG, PNG, WEBP' + (allowedMimes.has('application/pdf') ? ', atau PDF.' : '.'));
        err.statusCode = 400;
        return cb(err);
      }
      cb(null, true);
    },
  });
}

const uploadProductImage = createUploader({ dir: DIRECTORIES.produk, allowedMimes: IMAGE_MIME_TYPES, maxSizeMb: 5 });
const uploadPostImage = createUploader({ dir: DIRECTORIES.postingan, allowedMimes: IMAGE_MIME_TYPES, maxSizeMb: 5 });
const uploadGalleryImage = createUploader({ dir: DIRECTORIES.gallery, allowedMimes: IMAGE_MIME_TYPES, maxSizeMb: 5 });
const uploadVillageAssets = createUploader({ dir: DIRECTORIES.village, allowedMimes: IMAGE_MIME_TYPES, maxSizeMb: 5 });
const uploadEmergencyImage = createUploader({ dir: DIRECTORIES.emergency, allowedMimes: IMAGE_MIME_TYPES, maxSizeMb: 5 });
const uploadSuratLampiran = createUploader({ dir: DIRECTORIES.suratLampiran, allowedMimes: DOC_MIME_TYPES, maxSizeMb: 10 });
const uploadSuratHasil = createUploader({ dir: DIRECTORIES.suratHasil, allowedMimes: DOC_MIME_TYPES, maxSizeMb: 10 });

function toPublicUploadUrl(file, folder) {
  if (!file) return null;
  return `/uploads/public/${folder}/${file.filename}`;
}

function toPrivateUploadPath(file, folder) {
  if (!file) return null;
  return `${folder}/${file.filename}`;
}

function resolvePrivateFile(storedRelPath) {
  if (!storedRelPath) return null;
  const cleanRel = storedRelPath.replace(/^\/+/, '');
  const fullPath = path.resolve(UPLOADS_ROOT, 'private', cleanRel);
  const privateRoot = path.resolve(UPLOADS_ROOT, 'private');
  if (!fullPath.startsWith(privateRoot)) {
    return null;
  }
  return fullPath;
}

module.exports = {
  UPLOADS_ROOT,
  DIRECTORIES,
  uploadProductImage,
  uploadPostImage,
  uploadGalleryImage,
  uploadVillageAssets,
  uploadEmergencyImage,
  uploadSuratLampiran,
  uploadSuratHasil,
  toPublicUploadUrl,
  toPrivateUploadPath,
  resolvePrivateFile,
};

