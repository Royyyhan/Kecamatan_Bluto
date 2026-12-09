const { pool } = require('../config/database');
const { productCreateSchema, productStatusSchema } = require('../validators/schemas');
const { successResponse, errorResponse, parsePagination } = require('../utils/apiResponse');
const { recordAuditLog } = require('../utils/auditLogger');
const { savePublicUploadToDb } = require('../utils/fileStorage');

async function listCategories(_req, res, next) {
  try {
    const [rows] = await pool.execute('SELECT * FROM product_categories ORDER BY id ASC');
    return successResponse(res, { message: 'Daftar kategori produk berhasil diambil.', data: rows });
  } catch (err) {
    next(err);
  }
}

async function listPublicProducts(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const search = (req.query.search || '').trim();
    const categoryId = req.query.category_id ? Number(req.query.category_id) : null;
    const categorySlug = (req.query.kategori || '').trim();

    const conditions = ["p.status = 'published'"];
    const params = [];

    if (categoryId) {
      conditions.push('p.category_id = ?');
      params.push(categoryId);
    }
    if (categorySlug) {
      conditions.push('(pc.slug = ? OR pc.nama_kategori = ?)');
      params.push(categorySlug, categorySlug);
    }
    if (search) {
      conditions.push('(p.nama_produk LIKE ? OR p.deskripsi LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM products p
       JOIN product_categories pc ON pc.id = p.category_id
       ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT p.*, pc.nama_kategori, pc.slug AS category_slug,
              u.nama AS penjual_nama, COALESCE(p.kontak_penjual, u.no_hp) AS kontak_penjual_aktif
       FROM products p
       JOIN product_categories pc ON pc.id = p.category_id
       JOIN users u ON u.id = p.created_by
       ${whereClause}
       ORDER BY p.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return successResponse(res, {
      message: 'Daftar produk UMKM berhasil diambil.',
      data: rows,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

async function listMyProducts(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const [countRows] = await pool.execute(
      'SELECT COUNT(*) AS total FROM products WHERE created_by = ?',
      [req.user.id]
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT p.*, pc.nama_kategori, pc.slug AS category_slug
       FROM products p
       JOIN product_categories pc ON pc.id = p.category_id
       WHERE p.created_by = ?
       ORDER BY p.created_at DESC
       LIMIT ? OFFSET ?`,
      [req.user.id, limit, offset]
    );

    return successResponse(res, {
      message: 'Daftar produk milik Anda berhasil diambil.',
      data: rows,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

async function getProductDetail(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [rows] = await pool.execute(
      `SELECT p.*, pc.nama_kategori, pc.slug AS category_slug,
              u.nama AS penjual_nama, COALESCE(p.kontak_penjual, u.no_hp) AS kontak_penjual_aktif
       FROM products p
       JOIN product_categories pc ON pc.id = p.category_id
       JOIN users u ON u.id = p.created_by
       WHERE p.id = ? LIMIT 1`,
      [id]
    );
    if (rows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Produk tidak ditemukan.' });
    }
    const product = rows[0];
    const canView =
      product.status === 'published' ||
      (req.user && (req.user.role === 'admin' || req.user.id === product.created_by));
    if (!canView) {
      return errorResponse(res, { statusCode: 403, message: 'Produk tidak tersedia untuk publik.' });
    }
    return successResponse(res, { message: 'Detail produk berhasil diambil.', data: product });
  } catch (err) {
    next(err);
  }
}

async function createProduct(req, res, next) {
  try {
    const parsed = productCreateSchema.parse(req.body);

    const [catRows] = await pool.execute('SELECT id FROM product_categories WHERE id = ? LIMIT 1', [parsed.category_id]);
    if (catRows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Kategori produk tidak ditemukan.' });
    }

    const fotoUrl = req.file ? await savePublicUploadToDb(req.file, 'products', req.user.id) : '/uploads/public/produk-default.svg';
    const initialStatus = req.user.role === 'admin' ? 'published' : 'pending';
    const kontak = parsed.kontak_penjual || req.user.no_hp;

    const [result] = await pool.execute(
      `INSERT INTO products (category_id, created_by, nama_produk, deskripsi, harga, kontak_penjual, foto, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [parsed.category_id, req.user.id, parsed.nama_produk, parsed.deskripsi, parsed.harga, kontak, fotoUrl, initialStatus]
    );

    if (req.user.role === 'admin') {
      await recordAuditLog({
        userId: req.user.id,
        aktivitas: 'CREATE_PRODUCT',
        tabelTerkait: 'products',
        recordId: result.insertId,
        deskripsi: `Admin menambahkan produk UMKM "${parsed.nama_produk}".`,
      });
    }

    const [rows] = await pool.execute(
      `SELECT p.*, pc.nama_kategori FROM products p JOIN product_categories pc ON pc.id = p.category_id WHERE p.id = ? LIMIT 1`,
      [result.insertId]
    );

    return successResponse(res, {
      statusCode: 201,
      message:
        initialStatus === 'published'
          ? 'Produk berhasil ditambahkan dan dipublikasikan.'
          : 'Produk berhasil dikirim dan menunggu moderasi aparat desa.',
      data: rows[0],
    });
  } catch (err) {
    next(err);
  }
}

async function updateProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [existingRows] = await pool.execute('SELECT * FROM products WHERE id = ? LIMIT 1', [id]);
    if (existingRows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Produk tidak ditemukan.' });
    }

    const existing = existingRows[0];
    if (req.user.role !== 'admin' && existing.created_by !== req.user.id) {
      return errorResponse(res, { statusCode: 403, message: 'Anda tidak berhak mengubah produk ini.' });
    }

    const parsed = productCreateSchema.parse(req.body);
    const fotoUrl = req.file ? await savePublicUploadToDb(req.file, 'products', req.user.id) : existing.foto;
    const nextStatus = req.user.role === 'admin' ? existing.status : 'pending';

    await pool.execute(
      `UPDATE products
       SET category_id = ?, nama_produk = ?, deskripsi = ?, harga = ?, kontak_penjual = ?, foto = ?, status = ?
       WHERE id = ?`,
      [
        parsed.category_id,
        parsed.nama_produk,
        parsed.deskripsi,
        parsed.harga,
        parsed.kontak_penjual || existing.kontak_penjual,
        fotoUrl,
        nextStatus,
        id,
      ]
    );

    if (req.user.role === 'admin') {
      await recordAuditLog({
        userId: req.user.id,
        aktivitas: 'UPDATE_PRODUCT',
        tabelTerkait: 'products',
        recordId: id,
        deskripsi: `Admin memperbarui produk UMKM "${parsed.nama_produk}".`,
      });
    }

    const [updated] = await pool.execute(
      `SELECT p.*, pc.nama_kategori FROM products p JOIN product_categories pc ON pc.id = p.category_id WHERE p.id = ? LIMIT 1`,
      [id]
    );

    return successResponse(res, {
      message: 'Produk berhasil diperbarui.',
      data: updated[0],
    });
  } catch (err) {
    next(err);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [existingRows] = await pool.execute('SELECT * FROM products WHERE id = ? LIMIT 1', [id]);
    if (existingRows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Produk tidak ditemukan.' });
    }

    const existing = existingRows[0];
    if (req.user.role !== 'admin' && existing.created_by !== req.user.id) {
      return errorResponse(res, { statusCode: 403, message: 'Anda tidak berhak menghapus produk ini.' });
    }

    await pool.execute('DELETE FROM products WHERE id = ?', [id]);

    if (req.user.role === 'admin') {
      await recordAuditLog({
        userId: req.user.id,
        aktivitas: 'DELETE_PRODUCT',
        tabelTerkait: 'products',
        recordId: id,
        deskripsi: `Admin menghapus produk UMKM "${existing.nama_produk}".`,
      });
    }

    return successResponse(res, { message: 'Produk berhasil dihapus.', data: null });
  } catch (err) {
    next(err);
  }
}

async function adminListProducts(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const status = (req.query.status || '').trim();
    const categoryId = req.query.category_id ? Number(req.query.category_id) : null;
    const search = (req.query.search || '').trim();

    const conditions = [];
    const params = [];

    if (status) {
      conditions.push('p.status = ?');
      params.push(status);
    }
    if (categoryId) {
      conditions.push('p.category_id = ?');
      params.push(categoryId);
    }
    if (search) {
      conditions.push('(p.nama_produk LIKE ? OR u.nama LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM products p JOIN users u ON u.id = p.created_by ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT p.*, pc.nama_kategori, u.nama AS penjual_nama, u.no_hp AS penjual_no_hp
       FROM products p
       JOIN product_categories pc ON pc.id = p.category_id
       JOIN users u ON u.id = p.created_by
       ${whereClause}
       ORDER BY p.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return successResponse(res, {
      message: 'Daftar seluruh produk market berhasil diambil.',
      data: rows,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

async function adminUpdateProductStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const parsed = productStatusSchema.parse(req.body);

    const [existing] = await pool.execute('SELECT id, nama_produk FROM products WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Produk tidak ditemukan.' });
    }

    await pool.execute(
      'UPDATE products SET status = ?, catatan_admin = ? WHERE id = ?',
      [parsed.status, parsed.catatan_admin || null, id]
    );

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'MODERATE_PRODUCT',
      tabelTerkait: 'products',
      recordId: id,
      deskripsi: `Admin mengubah status produk "${existing[0].nama_produk}" menjadi ${parsed.status}.`,
    });

    return successResponse(res, {
      message: `Status produk diubah menjadi ${parsed.status}.`,
      data: { id, status: parsed.status },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listCategories,
  listPublicProducts,
  listMyProducts,
  getProductDetail,
  createProduct,
  updateProduct,
  deleteProduct,
  adminListProducts,
  adminUpdateProductStatus,
};

