const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { pool } = require('../config/database');
const { errorResponse } = require('../utils/apiResponse');

async function authenticate(req, res, next) {
  try {
    const token = req.cookies?.[config.jwt.cookieName];
    if (!token) {
      return errorResponse(res, {
        statusCode: 401,
        message: 'Sesi autentikasi tidak ditemukan. Silakan login terlebih dahulu.',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, config.jwt.secret);
    } catch (err) {
      res.clearCookie(config.jwt.cookieName, {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.isProduction,
      });
      return errorResponse(res, {
        statusCode: 401,
        message:
          err.name === 'TokenExpiredError'
            ? 'Sesi Anda telah berakhir. Silakan login kembali.'
            : 'Token autentikasi tidak valid.',
      });
    }

    const [rows] = await pool.execute(
      `SELECT id, nik, nama, no_hp, peran AS role, alamat, status, foto_profil, dibuat_pada, diperbarui_pada
       FROM pengguna WHERE id = ? LIMIT 1`,
      [decoded.sub]
    );

    if (rows.length === 0) {
      res.clearCookie(config.jwt.cookieName);
      return errorResponse(res, {
        statusCode: 401,
        message: 'Akun pengguna tidak ditemukan.',
      });
    }

    const user = rows[0];
    if (user.status !== 'active') {
      res.clearCookie(config.jwt.cookieName);
      return errorResponse(res, {
        statusCode: 403,
        message: 'Akun Anda sedang dinonaktifkan. Silakan hubungi aparat desa.',
      });
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const token = req.cookies?.[config.jwt.cookieName];
    if (!token) {
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(token, config.jwt.secret);
    const [rows] = await pool.execute(
      `SELECT id, nik, nama, no_hp, peran AS role, alamat, status, foto_profil
       FROM pengguna WHERE id = ? AND status = 'active' LIMIT 1`,
      [decoded.sub]
    );
    req.user = rows[0] || null;
    next();
  } catch {
    req.user = null;
    next();
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return errorResponse(res, {
        statusCode: 401,
        message: 'Autentikasi diperlukan.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return errorResponse(res, {
        statusCode: 403,
        message: 'Anda tidak memiliki hak akses untuk fitur atau endpoint ini.',
      });
    }

    next();
  };
}

module.exports = {
  authenticate,
  optionalAuth,
  requireRole,
};

