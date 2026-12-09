const { pool } = require('../config/database');
const { postSchema } = require('../validators/schemas');
const { successResponse, errorResponse, parsePagination } = require('../utils/apiResponse');
const { createSlug } = require('../utils/slugify');
const { recordAuditLog } = require('../utils/auditLogger');
const { savePublicUploadToDb } = require('../utils/fileStorage');

async function ensureUniqueSlug(baseTitle, excludeId = null) {
  const base = createSlug(baseTitle) || `artikel-${Date.now()}`;
  let candidate = base;
  let counter = 1;
  while (true) {
    const [rows] = await pool.execute(
      excludeId
        ? 'SELECT id FROM posts WHERE slug = ? AND id != ? LIMIT 1'
        : 'SELECT id FROM posts WHERE slug = ? LIMIT 1',
      excludeId ? [candidate, excludeId] : [candidate]
    );
    if (rows.length === 0) return candidate;
    candidate = `${base}-${counter++}`;
  }
}

async function listPublicPosts(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const kategori = (req.query.kategori || '').trim();
    const subKategori = (req.query.sub_kategori || '').trim();
    const search = (req.query.search || '').trim();

    const conditions = ["p.status = 'published'"];
    const params = [];

    if (kategori && ['berita', 'edukasi', 'pengumuman'].includes(kategori)) {
      conditions.push('p.kategori = ?');
      params.push(kategori);
    }
    if (subKategori) {
      conditions.push('p.sub_kategori = ?');
      params.push(subKategori);
    }
    if (search) {
      conditions.push('(p.judul LIKE ? OR p.ringkasan LIKE ? OR p.konten LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM posts p ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT p.*, COALESCE(u.nama, 'Redaksi DesaDigital') AS author_nama
       FROM posts p
       LEFT JOIN users u ON u.id = p.author_id
       ${whereClause}
       ORDER BY COALESCE(p.published_at, p.created_at) DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return successResponse(res, {
      message: 'Daftar artikel berhasil diambil.',
      data: rows,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

async function getPostBySlug(req, res, next) {
  try {
    const slug = req.params.slug;
    const [rows] = await pool.execute(
      `SELECT p.*, COALESCE(u.nama, 'Redaksi DesaDigital') AS author_nama
       FROM posts p
       LEFT JOIN users u ON u.id = p.author_id
       WHERE p.slug = ? LIMIT 1`,
      [slug]
    );
    if (rows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Artikel atau berita tidak ditemukan.' });
    }
    const post = rows[0];
    if (post.status !== 'published' && (!req.user || req.user.role !== 'admin')) {
      return errorResponse(res, { statusCode: 404, message: 'Artikel belum dipublikasikan.' });
    }

    return successResponse(res, { message: 'Detail artikel berhasil diambil.', data: post });
  } catch (err) {
    next(err);
  }
}

async function adminListPosts(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const kategori = (req.query.kategori || '').trim();
    const status = (req.query.status || '').trim();
    const search = (req.query.search || '').trim();

    const conditions = [];
    const params = [];

    if (kategori) {
      conditions.push('p.kategori = ?');
      params.push(kategori);
    }
    if (status) {
      conditions.push('p.status = ?');
      params.push(status);
    }
    if (search) {
      conditions.push('(p.judul LIKE ? OR p.ringkasan LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM posts p ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT p.*, COALESCE(u.nama, 'Admin Desa') AS author_nama
       FROM posts p
       LEFT JOIN users u ON u.id = p.author_id
       ${whereClause}
       ORDER BY p.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return successResponse(res, {
      message: 'Daftar konten admin berhasil diambil.',
      data: rows,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

async function adminCreatePost(req, res, next) {
  try {
    const parsed = postSchema.parse(req.body);
    const slug = await ensureUniqueSlug(parsed.judul);
    const gambar = req.file ? await savePublicUploadToDb(req.file, 'posts', req.user.id) : '/uploads/public/berita-default.svg';
    const publishedAt =
      parsed.status === 'published'
        ? (parsed.published_at ? new Date(parsed.published_at) : new Date())
        : null;

    const [result] = await pool.execute(
      `INSERT INTO posts (author_id, kategori, sub_kategori, judul, slug, ringkasan, konten, gambar, video_url, status, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        parsed.kategori,
        parsed.sub_kategori || null,
        parsed.judul,
        slug,
        parsed.ringkasan,
        parsed.konten,
        gambar,
        parsed.video_url || null,
        parsed.status,
        publishedAt,
      ]
    );

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'CREATE_POST',
      tabelTerkait: 'posts',
      recordId: result.insertId,
      deskripsi: `Admin membuat ${parsed.kategori} berjudul "${parsed.judul}" (${parsed.status}).`,
    });

    const [rows] = await pool.execute('SELECT * FROM posts WHERE id = ? LIMIT 1', [result.insertId]);
    return successResponse(res, { statusCode: 201, message: 'Konten berhasil disimpan.', data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function adminUpdatePost(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [existingRows] = await pool.execute('SELECT * FROM posts WHERE id = ? LIMIT 1', [id]);
    if (existingRows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Konten tidak ditemukan.' });
    }
    const existing = existingRows[0];
    const parsed = postSchema.parse(req.body);
    const slug = parsed.judul !== existing.judul ? await ensureUniqueSlug(parsed.judul, id) : existing.slug;
    const gambar = req.file ? await savePublicUploadToDb(req.file, 'posts', req.user.id) : existing.gambar;
    const publishedAt =
      parsed.status === 'published'
        ? (parsed.published_at ? new Date(parsed.published_at) : existing.published_at || new Date())
        : null;

    await pool.execute(
      `UPDATE posts
       SET kategori = ?, sub_kategori = ?, judul = ?, slug = ?, ringkasan = ?, konten = ?,
           gambar = ?, video_url = ?, status = ?, published_at = ?
       WHERE id = ?`,
      [
        parsed.kategori,
        parsed.sub_kategori || null,
        parsed.judul,
        slug,
        parsed.ringkasan,
        parsed.konten,
        gambar,
        parsed.video_url || null,
        parsed.status,
        publishedAt,
        id,
      ]
    );

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'UPDATE_POST',
      tabelTerkait: 'posts',
      recordId: id,
      deskripsi: `Admin memperbarui ${parsed.kategori} "${parsed.judul}".`,
    });

    const [updated] = await pool.execute('SELECT * FROM posts WHERE id = ? LIMIT 1', [id]);
    return successResponse(res, { message: 'Konten berhasil diperbarui.', data: updated[0] });
  } catch (err) {
    next(err);
  }
}

async function adminDeletePost(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [existingRows] = await pool.execute('SELECT id, judul FROM posts WHERE id = ? LIMIT 1', [id]);
    if (existingRows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Konten tidak ditemukan.' });
    }

    await pool.execute('DELETE FROM posts WHERE id = ?', [id]);

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'DELETE_POST',
      tabelTerkait: 'posts',
      recordId: id,
      deskripsi: `Admin menghapus konten "${existingRows[0].judul}".`,
    });

    return successResponse(res, { message: 'Konten berhasil dihapus.', data: null });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listPublicPosts,
  getPostBySlug,
  adminListPosts,
  adminCreatePost,
  adminUpdatePost,
  adminDeletePost,
};

