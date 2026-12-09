const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { pool } = require('../config/database');
const { registerSchema, loginSchema } = require('../validators/schemas');
const { successResponse, errorResponse } = require('../utils/apiResponse');

const BCRYPT_ROUNDS = 10;

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: config.isProduction ? 'strict' : 'lax',
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  };
}

function issueAuthCookie(res, user) {
  const token = jwt.sign(
    { sub: user.id, role: user.role },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
  res.cookie(config.jwt.cookieName, token, getCookieOptions());
}

async function register(req, res, next) {
  try {
    const parsed = registerSchema.parse(req.body);

    const [existing] = await pool.execute(
      'SELECT id FROM pengguna WHERE nik = ? LIMIT 1',
      [parsed.nik]
    );
    if (existing.length > 0) {
      return errorResponse(res, {
        statusCode: 409,
        message: 'NIK sudah terdaftar. Silakan login atau hubungi aparat desa.',
      });
    }

    const passwordHash = await bcrypt.hash(parsed.password, BCRYPT_ROUNDS);

    // Role selalu 'user' dan tidak dapat ditentukan dari frontend
    const [result] = await pool.execute(
      `INSERT INTO pengguna (nik, nama, no_hp, kata_sandi_hash, peran, alamat, status)
       VALUES (?, ?, ?, ?, 'user', ?, 'active')`,
      [parsed.nik, parsed.nama, parsed.no_hp, passwordHash, parsed.alamat]
    );

    const [rows] = await pool.execute(
      `SELECT id, nik, nama, no_hp, peran AS role, alamat, status, dibuat_pada
       FROM pengguna WHERE id = ? LIMIT 1`,
      [result.insertId]
    );

    const newUser = rows[0];
    return successResponse(res, {
      statusCode: 201,
      message: 'Registrasi berhasil. Silakan login untuk menggunakan layanan.',
      data: { user: newUser },
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const parsed = loginSchema.parse(req.body);

    const [rows] = await pool.execute(
      `SELECT id, nik, nama, no_hp, kata_sandi_hash, peran AS role, alamat, status, foto_profil, dibuat_pada
       FROM pengguna WHERE nik = ? LIMIT 1`,
      [parsed.nik]
    );

    if (rows.length === 0) {
      return errorResponse(res, {
        statusCode: 401,
        message: 'NIK atau password salah.',
      });
    }

    const account = rows[0];
    if (account.status !== 'active') {
      return errorResponse(res, {
        statusCode: 403,
        message: 'Akun Anda sedang dinonaktifkan. Hubungi aparat desa untuk aktivasi.',
      });
    }

    const isPasswordValid = await bcrypt.compare(parsed.password, account.kata_sandi_hash);
    if (!isPasswordValid) {
      return errorResponse(res, {
        statusCode: 401,
        message: 'NIK atau password salah.',
      });
    }

    const safeUser = {
      id: account.id,
      nik: account.nik,
      nama: account.nama,
      no_hp: account.no_hp,
      role: account.role,
      alamat: account.alamat,
      status: account.status,
      foto_profil: account.foto_profil,
      dibuat_pada: account.dibuat_pada,
    };

    issueAuthCookie(res, safeUser);

    return successResponse(res, {
      statusCode: 200,
      message: 'Login berhasil.',
      data: { user: safeUser },
    });
  } catch (err) {
    next(err);
  }
}

async function me(req, res) {
  return successResponse(res, {
    statusCode: 200,
    message: 'Sesi pengguna aktif.',
    data: { user: req.user },
  });
}

async function logout(_req, res) {
  res.clearCookie(config.jwt.cookieName, {
    httpOnly: true,
    sameSite: config.isProduction ? 'strict' : 'lax',
    secure: config.isProduction,
    path: '/',
  });
  return successResponse(res, {
    statusCode: 200,
    message: 'Logout berhasil.',
    data: null,
  });
}

module.exports = {
  register,
  login,
  me,
  logout,
};

