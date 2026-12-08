const { ZodError } = require('zod');
const multer = require('multer');
const { errorResponse } = require('../utils/apiResponse');

function notFoundHandler(req, res) {
  return errorResponse(res, {
    statusCode: 404,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
  });
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    const formatted = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return errorResponse(res, {
      statusCode: 400,
      message: formatted[0]?.message || 'Data yang dikirim tidak valid.',
      errors: formatted,
    });
  }

  if (err instanceof multer.MulterError) {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran file melebihi batas maksimal yang diizinkan.'
        : `Gagal mengunggah file: ${err.message}`;
    return errorResponse(res, { statusCode: 400, message: msg });
  }

  if (err && err.code === 'ER_DUP_ENTRY') {
    return errorResponse(res, {
      statusCode: 409,
      message: 'Data duplikat terdeteksi. Pastikan nilai unik tidak bertabrakan.',
    });
  }

  if (err && (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2')) {
    return errorResponse(res, {
      statusCode: 400,
      message: 'Relasi data tidak valid atau data masih digunakan oleh entitas lain.',
    });
  }

  const statusCode = err.statusCode || 500;
  const message =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'Terjadi kesalahan internal pada server.'
      : err.message || 'Terjadi kesalahan pada server.';

  if (statusCode >= 500) {
    console.error('[ServerError]', err.message);
  }

  return errorResponse(res, { statusCode, message });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};

