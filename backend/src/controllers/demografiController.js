const { pool } = require('../config/database');
const { demografiSchema } = require('../validators/schemas');
const { successResponse, errorResponse, parsePagination } = require('../utils/apiResponse');
const { recordAuditLog } = require('../utils/auditLogger');

async function getPublicDemografi(req, res, next) {
  try {
    const tahun = req.query.tahun ? Number(req.query.tahun) : null;
    const kategori = (req.query.kategori || '').trim();

    const [yearsRows] = await pool.execute(
      'SELECT DISTINCT tahun FROM demographic_statistics ORDER BY tahun DESC'
    );
    const availableYears = yearsRows.map((r) => r.tahun);
    const selectedYear = tahun || availableYears[0] || new Date().getFullYear();

    const conditions = ['tahun = ?'];
    const params = [selectedYear];
    if (kategori) {
      conditions.push('kategori = ?');
      params.push(kategori);
    }

    const [rows] = await pool.execute(
      `SELECT id, kategori, nama_indikator, nilai, satuan, tahun, keterangan, is_demo
       FROM demographic_statistics
       WHERE ${conditions.join(' AND ')}
       ORDER BY kategori ASC, id ASC`,
      params
    );

    return successResponse(res, {
      message: 'Data statistik demografi desa berhasil diambil.',
      data: {
        tahun: selectedYear,
        availableYears,
        items: rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function adminListDemografi(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const tahun = req.query.tahun ? Number(req.query.tahun) : null;
    const kategori = (req.query.kategori || '').trim();
    const search = (req.query.search || '').trim();

    const conditions = [];
    const params = [];

    if (tahun) {
      conditions.push('tahun = ?');
      params.push(tahun);
    }
    if (kategori) {
      conditions.push('kategori = ?');
      params.push(kategori);
    }
    if (search) {
      conditions.push('(nama_indikator LIKE ? OR kategori LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM demographic_statistics ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT * FROM demographic_statistics ${whereClause}
       ORDER BY tahun DESC, kategori ASC, id ASC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return successResponse(res, {
      message: 'Data demografi admin berhasil diambil.',
      data: rows,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

async function adminCreateDemografi(req, res, next) {
  try {
    const parsed = demografiSchema.parse(req.body);
    const [result] = await pool.execute(
      `INSERT INTO demographic_statistics (kategori, nama_indikator, nilai, satuan, tahun, keterangan, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        parsed.kategori,
        parsed.nama_indikator,
        parsed.nilai,
        parsed.satuan,
        parsed.tahun,
        parsed.keterangan || null,
        parsed.is_demo ?? 0,
      ]
    );

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'CREATE_DEMOGRAFI',
      tabelTerkait: 'demographic_statistics',
      recordId: result.insertId,
      deskripsi: `Admin menambah indikator demografi "${parsed.nama_indikator}" (${parsed.tahun}).`,
    });

    const [rows] = await pool.execute('SELECT * FROM demographic_statistics WHERE id = ? LIMIT 1', [result.insertId]);
    return successResponse(res, { statusCode: 201, message: 'Data demografi berhasil ditambahkan.', data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function adminUpdateDemografi(req, res, next) {
  try {
    const id = Number(req.params.id);
    const parsed = demografiSchema.parse(req.body);

    const [existing] = await pool.execute('SELECT id FROM demographic_statistics WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Data demografi tidak ditemukan.' });
    }

    await pool.execute(
      `UPDATE demographic_statistics
       SET kategori = ?, nama_indikator = ?, nilai = ?, satuan = ?, tahun = ?, keterangan = ?, is_demo = COALESCE(?, is_demo)
       WHERE id = ?`,
      [
        parsed.kategori,
        parsed.nama_indikator,
        parsed.nilai,
        parsed.satuan,
        parsed.tahun,
        parsed.keterangan || null,
        parsed.is_demo ?? null,
        id,
      ]
    );

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'UPDATE_DEMOGRAFI',
      tabelTerkait: 'demographic_statistics',
      recordId: id,
      deskripsi: `Admin memperbarui indikator demografi "${parsed.nama_indikator}".`,
    });

    const [updated] = await pool.execute('SELECT * FROM demographic_statistics WHERE id = ? LIMIT 1', [id]);
    return successResponse(res, { message: 'Data demografi berhasil diperbarui.', data: updated[0] });
  } catch (err) {
    next(err);
  }
}

async function adminDeleteDemografi(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [existing] = await pool.execute('SELECT id, nama_indikator FROM demographic_statistics WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Data demografi tidak ditemukan.' });
    }

    await pool.execute('DELETE FROM demographic_statistics WHERE id = ?', [id]);

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'DELETE_DEMOGRAFI',
      tabelTerkait: 'demographic_statistics',
      recordId: id,
      deskripsi: `Admin menghapus indikator demografi "${existing[0].nama_indikator}".`,
    });

    return successResponse(res, { message: 'Data demografi berhasil dihapus.', data: null });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPublicDemografi,
  adminListDemografi,
  adminCreateDemografi,
  adminUpdateDemografi,
  adminDeleteDemografi,
};

