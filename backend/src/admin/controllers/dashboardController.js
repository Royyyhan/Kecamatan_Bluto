const { pool } = require('../../config/database');
const { successResponse, errorResponse } = require('../../utils/apiResponse');

function readDateRange(query) {
  const from = String(query.from || '').trim();
  const to = String(query.to || '').trim();
  const isDate = (value) => {
    if (!value) return true;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  };
  if (!isDate(from) || !isDate(to) || (from && to && from > to)) {
    const err = new Error('Rentang tanggal tidak valid.');
    err.statusCode = 400;
    throw err;
  }
  return { from, to };
}

function dateConditions(column, range) {
  const conditions = [];
  const params = [];
  if (range.from) {
    conditions.push(`DATE(${column}) >= ?`);
    params.push(range.from);
  }
  if (range.to) {
    conditions.push(`DATE(${column}) <= ?`);
    params.push(range.to);
  }
  return {
    sql: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

async function getAdminDashboard(req, res, next) {
  try {
    const range = readDateRange(req.query);
    const suratDate = dateConditions('sa.diajukan_pada', range);
    const emergencyDate = dateConditions('er.dibuat_pada', range);
    const complaintDate = dateConditions('c.dibuat_pada', range);
    const auditDate = dateConditions('al.dibuat_pada', range);

    const [suratStatsRows] = await pool.execute(
      `SELECT COUNT(*) AS total, status, COUNT(*) AS jumlah
       FROM pengajuan_surat sa ${suratDate.sql} GROUP BY status WITH ROLLUP`,
      suratDate.params
    );
    const suratStatusRows = suratStatsRows.filter((row) => row.status !== null);
    const totalSurat = suratStatusRows.reduce((sum, row) => sum + Number(row.jumlah || 0), 0);
    const suratMenunggu = suratStatusRows
      .filter((row) => ['Diajukan', 'Sedang Ditinjau', 'Perlu Perbaikan'].includes(row.status))
      .reduce((sum, row) => sum + Number(row.jumlah || 0), 0);

    const [[emergencyStats]] = await pool.execute(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status = 'Baru' THEN 1 ELSE 0 END) AS menunggu
       FROM laporan_darurat er ${emergencyDate.sql}`,
      emergencyDate.params
    );
    const [[complaintStats]] = await pool.execute(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status IN ('Baru', 'Sedang Diproses') THEN 1 ELSE 0 END) AS menunggu
       FROM pengaduan c ${complaintDate.sql}`,
      complaintDate.params
    );

    const [latestSurat] = await pool.execute(
      `SELECT sa.id, sa.nomor_pengajuan, sa.status, sa.diajukan_pada, st.nama_layanan, u.nama AS pemohon_nama
       FROM pengajuan_surat sa
       JOIN jenis_layanan st ON st.id = sa.id_jenis_layanan
       JOIN pengguna u ON u.id = sa.id_pengguna
       ${suratDate.sql} ORDER BY sa.diajukan_pada DESC LIMIT 5`,
      suratDate.params
    );
    const [latestEmergency] = await pool.execute(
      `SELECT er.id, er.judul, er.jenis_kejadian, er.lokasi, er.status, er.dibuat_pada, u.nama AS pelapor_nama
       FROM laporan_darurat er JOIN pengguna u ON u.id = er.id_pengguna
       ${emergencyDate.sql} ORDER BY er.dibuat_pada DESC LIMIT 5`,
      emergencyDate.params
    );
    const [latestComplaints] = await pool.execute(
      `SELECT c.id, c.judul, c.status, c.dibuat_pada, u.nama AS pelapor_nama
       FROM pengaduan c JOIN pengguna u ON u.id = c.id_pengguna
       ${complaintDate.sql} ORDER BY c.dibuat_pada DESC LIMIT 5`,
      complaintDate.params
    );
    const [auditLogs] = await pool.execute(
      `SELECT al.id, al.aktivitas, al.tabel_terkait, al.id_rekaman, al.deskripsi, al.dibuat_pada,
              u.nama AS actor_nama
       FROM log_audit al LEFT JOIN pengguna u ON u.id = al.id_pengguna
       ${auditDate.sql} ORDER BY al.dibuat_pada DESC LIMIT 20`,
      auditDate.params
    );
    const [emergencyByStatus] = await pool.execute(
      `SELECT status, COUNT(*) AS jumlah FROM laporan_darurat er ${emergencyDate.sql} GROUP BY status`,
      emergencyDate.params
    );
    const [complaintsByStatus] = await pool.execute(
      `SELECT status, COUNT(*) AS jumlah FROM pengaduan c ${complaintDate.sql} GROUP BY status`,
      complaintDate.params
    );

    return successResponse(res, {
      message: 'Ringkasan layanan berhasil diambil.',
      data: {
        range,
        stats: {
          total_surat: totalSurat,
          surat_menunggu: suratMenunggu,
          total_emergency: Number(emergencyStats.total || 0),
          emergency_baru: Number(emergencyStats.menunggu || 0),
          total_complaints: Number(complaintStats.total || 0),
          complaints_terbuka: Number(complaintStats.menunggu || 0),
        },
        charts: {
          suratByStatus: suratStatusRows.map(({ status, jumlah }) => ({ status, jumlah: Number(jumlah) })),
          emergencyByStatus: emergencyByStatus.map(({ status, jumlah }) => ({ status, jumlah: Number(jumlah) })),
          complaintsByStatus: complaintsByStatus.map(({ status, jumlah }) => ({ status, jumlah: Number(jumlah) })),
          layananPerbandingan: [
            { nama: 'E-Surat', jumlah: totalSurat },
            { nama: 'Emergensi', jumlah: Number(emergencyStats.total || 0) },
            { nama: 'E-Complain', jumlah: Number(complaintStats.total || 0) },
          ],
        },
        latestSurat,
        latestEmergency,
        latestComplaints,
        auditLogs,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function exportAdminReport(req, res, next) {
  try {
    const range = readDateRange(req.query);
    const suratDate = dateConditions('sa.diajukan_pada', range);
    const emergencyDate = dateConditions('er.dibuat_pada', range);
    const complaintDate = dateConditions('c.dibuat_pada', range);
    const [suratRows] = await pool.execute(
      `SELECT 'E-Surat' AS layanan, sa.urgensi,
              sa.nomor_pengajuan AS nomor,
              u.nama AS warga, u.nik, st.nama_layanan AS rincian,
              sa.status, sa.diajukan_pada AS tanggal
       FROM pengajuan_surat sa JOIN pengguna u ON u.id = sa.id_pengguna
       JOIN jenis_layanan st ON st.id = sa.id_jenis_layanan
       ${suratDate.sql}`,
      suratDate.params
    );
    const [emergencyRows] = await pool.execute(
      `SELECT 'Emergensi' AS layanan, CONCAT('EMG-', er.id) AS nomor,
              u.nama AS warga, u.nik, CONCAT(er.judul, ' — ', er.lokasi) AS rincian,
              er.status, er.dibuat_pada AS tanggal
       FROM laporan_darurat er JOIN pengguna u ON u.id = er.id_pengguna
       ${emergencyDate.sql}`,
      emergencyDate.params
    );
    const [complaintRows] = await pool.execute(
      `SELECT 'E-Complain' AS layanan, CONCAT('CMP-', c.id) AS nomor,
              u.nama AS warga, u.nik, c.judul AS rincian,
              c.status, c.dibuat_pada AS tanggal
       FROM pengaduan c JOIN pengguna u ON u.id = c.id_pengguna
       ${complaintDate.sql}`,
      complaintDate.params
    );
    const data = [...suratRows, ...emergencyRows, ...complaintRows]
      .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));
    return successResponse(res, {
      message: 'Data laporan layanan berhasil disiapkan.',
      data: { range, rows: data },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAdminDashboard,
  exportAdminReport,
};
