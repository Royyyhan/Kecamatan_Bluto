const { pool } = require('../config/database');
const { keuanganSchema } = require('../validators/schemas');
const { successResponse, errorResponse, parsePagination } = require('../utils/apiResponse');
const { recordAuditLog } = require('../utils/auditLogger');

async function getPublicKeuangan(req, res, next) {
  try {
    const tahun = req.query.tahun ? Number(req.query.tahun) : null;
    const jenis = (req.query.jenis_anggaran || '').trim();

    const [yearsRows] = await pool.execute(
      `SELECT DISTINCT tahun_anggaran FROM village_finances WHERE status_publikasi = 'published' ORDER BY tahun_anggaran DESC`
    );
    const availableYears = yearsRows.map((r) => r.tahun_anggaran);
    const selectedYear = tahun || availableYears[0] || new Date().getFullYear();

    const conditions = ["status_publikasi = 'published'", 'tahun_anggaran = ?'];
    const params = [selectedYear];

    if (jenis && ['pendapatan', 'belanja', 'pembiayaan'].includes(jenis)) {
      conditions.push('jenis_anggaran = ?');
      params.push(jenis);
    }

    const [rows] = await pool.execute(
      `SELECT * FROM village_finances
       WHERE ${conditions.join(' AND ')}
       ORDER BY FIELD(jenis_anggaran, 'pendapatan', 'belanja', 'pembiayaan'), id ASC`,
      params
    );

    const [summaryRows] = await pool.execute(
      `SELECT jenis_anggaran,
              COALESCE(SUM(jumlah_anggaran), 0) AS total_anggaran,
              COALESCE(SUM(jumlah_realisasi), 0) AS total_realisasi
       FROM village_finances
       WHERE status_publikasi = 'published' AND tahun_anggaran = ?
       GROUP BY jenis_anggaran`,
      [selectedYear]
    );

    const summary = {
      pendapatan: { anggaran: 0, realisasi: 0 },
      belanja: { anggaran: 0, realisasi: 0 },
      pembiayaan: { anggaran: 0, realisasi: 0 },
    };
    for (const row of summaryRows) {
      summary[row.jenis_anggaran] = {
        anggaran: Number(row.total_anggaran),
        realisasi: Number(row.total_realisasi),
      };
    }

    return successResponse(res, {
      message: 'Data transparansi APBDesa berhasil diambil.',
      data: {
        tahun: selectedYear,
        availableYears,
        summary,
        items: rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function adminListKeuangan(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const tahun = req.query.tahun ? Number(req.query.tahun) : null;
    const jenis = (req.query.jenis_anggaran || '').trim();
    const search = (req.query.search || '').trim();

    const conditions = [];
    const params = [];

    if (tahun) {
      conditions.push('tahun_anggaran = ?');
      params.push(tahun);
    }
    if (jenis) {
      conditions.push('jenis_anggaran = ?');
      params.push(jenis);
    }
    if (search) {
      conditions.push('(kategori LIKE ? OR deskripsi LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM village_finances ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT * FROM village_finances ${whereClause}
       ORDER BY tahun_anggaran DESC, FIELD(jenis_anggaran, 'pendapatan', 'belanja', 'pembiayaan'), id ASC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return successResponse(res, {
      message: 'Data keuangan admin berhasil diambil.',
      data: rows,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

async function adminCreateKeuangan(req, res, next) {
  try {
    const parsed = keuanganSchema.parse(req.body);
    const [result] = await pool.execute(
      `INSERT INTO village_finances (tahun_anggaran, jenis_anggaran, kategori, deskripsi, jumlah_anggaran, jumlah_realisasi, status_publikasi, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        parsed.tahun_anggaran,
        parsed.jenis_anggaran,
        parsed.kategori,
        parsed.deskripsi,
        parsed.jumlah_anggaran,
        parsed.jumlah_realisasi,
        parsed.status_publikasi,
        parsed.is_demo ?? 0,
      ]
    );

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'CREATE_KEUANGAN',
      tabelTerkait: 'village_finances',
      recordId: result.insertId,
      deskripsi: `Admin menambah pos anggaran ${parsed.jenis_anggaran} "${parsed.kategori}" (${parsed.tahun_anggaran}).`,
    });

    const [rows] = await pool.execute('SELECT * FROM village_finances WHERE id = ? LIMIT 1', [result.insertId]);
    return successResponse(res, { statusCode: 201, message: 'Data anggaran berhasil ditambahkan.', data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function adminUpdateKeuangan(req, res, next) {
  try {
    const id = Number(req.params.id);
    const parsed = keuanganSchema.parse(req.body);

    const [existing] = await pool.execute('SELECT id FROM village_finances WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Data anggaran tidak ditemukan.' });
    }

    await pool.execute(
      `UPDATE village_finances
       SET tahun_anggaran = ?, jenis_anggaran = ?, kategori = ?, deskripsi = ?,
           jumlah_anggaran = ?, jumlah_realisasi = ?, status_publikasi = ?, is_demo = COALESCE(?, is_demo)
       WHERE id = ?`,
      [
        parsed.tahun_anggaran,
        parsed.jenis_anggaran,
        parsed.kategori,
        parsed.deskripsi,
        parsed.jumlah_anggaran,
        parsed.jumlah_realisasi,
        parsed.status_publikasi,
        parsed.is_demo ?? null,
        id,
      ]
    );

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'UPDATE_KEUANGAN',
      tabelTerkait: 'village_finances',
      recordId: id,
      deskripsi: `Admin memperbarui pos anggaran "${parsed.kategori}" (${parsed.tahun_anggaran}).`,
    });

    const [updated] = await pool.execute('SELECT * FROM village_finances WHERE id = ? LIMIT 1', [id]);
    return successResponse(res, { message: 'Data anggaran berhasil diperbarui.', data: updated[0] });
  } catch (err) {
    next(err);
  }
}

async function adminDeleteKeuangan(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [existing] = await pool.execute('SELECT id, kategori FROM village_finances WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Data anggaran tidak ditemukan.' });
    }

    await pool.execute('DELETE FROM village_finances WHERE id = ?', [id]);

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'DELETE_KEUANGAN',
      tabelTerkait: 'village_finances',
      recordId: id,
      deskripsi: `Admin menghapus pos anggaran "${existing[0].kategori}".`,
    });

    return successResponse(res, { message: 'Data anggaran berhasil dihapus.', data: null });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPublicKeuangan,
  adminListKeuangan,
  adminCreateKeuangan,
  adminUpdateKeuangan,
  adminDeleteKeuangan,
};

