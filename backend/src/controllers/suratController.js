const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { pool } = require('../config/database');
const { suratCreateSchema, suratStatusSchema, suratUrgencySchema } = require('../validators/schemas');
const { successResponse, errorResponse, parsePagination } = require('../utils/apiResponse');
const { safeJsonParse } = require('../utils/slugify');
const { recordAuditLog } = require('../utils/auditLogger');
const { notifyAdmins, notifyUser } = require('../utils/notifications');
const { toPrivateUploadPath, resolvePrivateFile } = require('../middlewares/upload');
const { suratTemplateCatalog } = require('../services/suratTemplateCatalog');

const execFileAsync = promisify(execFile);
const SURAT_TEMPLATE_FILES = {
  'SK-TIDAK-MAMPU': 'SURAT KET TIDAK MAMPU.doc',
  'SK-KELAKUAN-BAIK': 'SURAT KETERANGAN KELAKUAN BAIK.doc',
  'SK-DOMISILI-PERORANGAN': 'SURAT KETERANGAN DOMISILI.doc',
  'SK-DOMISILI-INSTANSI': 'SURAT KETERANGAN DOMISILI.doc',
  'SK-IZIN-USAHA': 'SURAT KETERANGAN USAHA.docx',
  'SK-KEHILANGAN': 'SURAT KETERANGAN HILANG.doc',
  'SK-KERJA-LUAR-DAERAH': 'SURAT KETERANGAN JALAN BEPERGIAN LUAR KOTA.doc',
  'SK-BEDA-IDENTITAS': 'SURAT KETERANGAN SATU NAMA.doc',
  'SK-KEMATIAN': 'SURAT KETERANGAN KEMATIAN.doc',
  'SK-KELAHIRAN': 'SURAT KETERANGAN LAHIR.doc',
  'SK-PINDAH-KELUAR': 'SURAT PENGANTAR PINDAH.doc',
  'SP-SKCK': 'SURAT KETERANGAN KELAKUAN BAIK.doc',
  'SP-KTP': 'SURAT KETERANGAN KTP SEMENTARA.doc',
  'SURAT-PERNIKAHAN': 'SURAT KETERANGAN PERNIKAHAN ASAL USUL.doc',
  ...Object.fromEntries(suratTemplateCatalog.map((item) => [item.code, item.filename])),
};

function parseFileList(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  const trimmed = String(raw).trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    const parsed = safeJsonParse(trimmed, []);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => {
          if (typeof item === 'string') {
            return { path: item, originalName: path.basename(item), size: null };
          }
          if (item && (item.path || item.blob_id)) {
            return {
              ...item,
              path: item.path || null,
              blob_id: item.blob_id ? Number(item.blob_id) : null,
              originalName: item.originalName || path.basename(item.path || 'dokumen.pdf'),
              size: item.size || null,
            };
          }
          return null;
        })
        .filter(Boolean);
    }
  }
  return [{ path: trimmed, originalName: path.basename(trimmed), size: null }];
}

function serializeUploadedFiles(files, folder) {
  return files.map((file) => ({
    path: toPrivateUploadPath(file, folder),
    originalName: file.originalname || file.filename,
    size: file.size || null,
  }));
}

function isDraftDocument(file) {
  return Boolean(file?.draft) || /^draft[\s_-]/i.test(String(file?.originalName || ''));
}

function formatServiceType(row) {
  return {
    ...row,
    persyaratan: safeJsonParse(row.persyaratan, []),
    skema_formulir: safeJsonParse(row.skema_formulir, []),
  };
}

function formatSuratRow(row, includeDrafts = false) {
  const lampiranList = parseFileList(row.daftar_lampiran);
  const storedDocuments = parseFileList(row.daftar_dokumen);
  const documentList = includeDrafts
    ? storedDocuments.map((file) => ({ ...file, draft: isDraftDocument(file) }))
    : row.status === 'Selesai'
      ? storedDocuments.filter((file) => !isDraftDocument(file))
      : [];
  return {
    ...row,
    data_formulir: safeJsonParse(row.data_formulir, {}),
    persyaratan: row.persyaratan ? safeJsonParse(row.persyaratan, []) : undefined,
    skema_formulir: row.skema_formulir ? safeJsonParse(row.skema_formulir, []) : undefined,
    lampiran_files: lampiranList.map((f, idx) => ({
      index: idx,
      originalName: f.originalName,
      size: f.size,
    })),
    document_files: documentList.map((f, idx) => ({
      index: idx,
      originalName: f.originalName,
      size: f.size,
      draft: isDraftDocument(f),
    })),
  };
}

async function generateNomorPengajuan() {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prefix = `SRT-${ym}-`;
  const [rows] = await pool.execute(
    `SELECT COUNT(*) AS cnt FROM pengajuan_surat WHERE nomor_pengajuan LIKE ?`,
    [`${prefix}%`]
  );
  const seq = String(rows[0].cnt + 1).padStart(4, '0');
  const randomTail = Math.floor(100 + Math.random() * 900);
  return `${prefix}${seq}-${randomTail}`;
}

async function listServiceTypes(req, res, next) {
  try {
    const kategori = (req.query.kategori || '').trim();
    const conditions = ['aktif = 1'];
    const params = [];

    if (kategori) {
      conditions.push('kategori = ?');
      params.push(kategori);
    }

    const [rows] = await pool.execute(
      `SELECT * FROM jenis_layanan WHERE ${conditions.join(' AND ')} ORDER BY id ASC`,
      params
    );

    return successResponse(res, {
      message: 'Daftar jenis layanan E-Surat berhasil diambil.',
      data: rows.map(formatServiceType),
    });
  } catch (err) {
    next(err);
  }
}

async function listUserSurat(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const status = (req.query.status || '').trim();

    const conditions = ['sa.id_pengguna = ?'];
    const params = [req.user.id];

    if (status) {
      conditions.push('sa.status = ?');
      params.push(status);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM pengajuan_surat sa ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT sa.*, st.nama_layanan, st.kategori AS kategori_layanan, st.kode_layanan,
              proc.nama AS processed_by_nama
       FROM pengajuan_surat sa
       JOIN jenis_layanan st ON st.id = sa.id_jenis_layanan
       LEFT JOIN pengguna proc ON proc.id = sa.diproses_oleh
       ${whereClause}
       ORDER BY sa.diajukan_pada DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return successResponse(res, {
      message: 'Riwayat pengajuan surat Anda berhasil diambil.',
      data: rows.map((row) => formatSuratRow(row)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getSuratDetail(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [rows] = await pool.execute(
      `SELECT sa.*, st.nama_layanan, st.kategori AS kategori_layanan, st.persyaratan, st.skema_formulir,
              u.nik AS pemohon_nik, u.nama AS pemohon_nama, u.no_hp AS pemohon_no_hp, u.alamat AS pemohon_alamat,
              proc.nama AS processed_by_nama
       FROM pengajuan_surat sa
       JOIN jenis_layanan st ON st.id = sa.id_jenis_layanan
       JOIN pengguna u ON u.id = sa.id_pengguna
       LEFT JOIN pengguna proc ON proc.id = sa.diproses_oleh
       WHERE sa.id = ? LIMIT 1`,
      [id]
    );

    if (rows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Pengajuan surat tidak ditemukan.' });
    }

    const surat = rows[0];
    if (req.user.role !== 'admin' && surat.id_pengguna !== req.user.id) {
      return errorResponse(res, { statusCode: 403, message: 'Anda tidak berhak mengakses pengajuan surat ini.' });
    }

    return successResponse(res, {
      message: 'Detail pengajuan surat berhasil diambil.',
      data: formatSuratRow(surat, req.user.role === 'admin'),
    });
  } catch (err) {
    next(err);
  }
}

async function createSurat(req, res, next) {
  try {
    const parsed = suratCreateSchema.parse(req.body);
    const formData = typeof parsed.data_formulir === 'string'
      ? safeJsonParse(parsed.data_formulir, null)
      : parsed.data_formulir;

    if (!formData || typeof formData !== 'object' || Array.isArray(formData)) {
      return errorResponse(res, { statusCode: 400, message: 'Format data formulir surat tidak valid.' });
    }

    const [serviceRows] = await pool.execute(
      'SELECT * FROM jenis_layanan WHERE id = ? AND aktif = 1 LIMIT 1',
      [parsed.id_jenis_layanan]
    );
    if (serviceRows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Jenis layanan surat tidak ditemukan atau tidak aktif.' });
    }

    const serviceType = formatServiceType(serviceRows[0]);
    for (const field of serviceType.skema_formulir) {
      if (field.required) {
        const val = formData[field.name];
        if (val === undefined || val === null || String(val).trim() === '') {
          return errorResponse(res, {
            statusCode: 400,
            message: `Kolom "${field.label}" wajib diisi.`,
          });
        }
      }
    }

    const nomorPengajuan = await generateNomorPengajuan();
    const uploadedFiles = Array.isArray(req.files) && req.files.length > 0
      ? req.files
      : req.file
        ? [req.file]
        : [];

    const [result] = await pool.execute(
      `INSERT INTO pengajuan_surat (nomor_pengajuan, id_pengguna, id_jenis_layanan, data_formulir, daftar_lampiran, status, urgensi)
       VALUES (?, ?, ?, ?, NULL, 'Diajukan', ?)`,
      [nomorPengajuan, req.user.id, serviceType.id, JSON.stringify(formData), parsed.urgensi]
    );

    if (uploadedFiles.length > 0) {
      const storedAttachments = await storeUploadedSuratDocuments(result.insertId, uploadedFiles, req.user.id, { forceFinal: true });
      await pool.execute(
        'UPDATE pengajuan_surat SET daftar_lampiran = ? WHERE id = ?',
        [JSON.stringify(storedAttachments), result.insertId]
      );
    }

    const [createdRows] = await pool.execute(
      `SELECT sa.*, st.nama_layanan, st.kategori AS kategori_layanan
       FROM pengajuan_surat sa
       JOIN jenis_layanan st ON st.id = sa.id_jenis_layanan
       WHERE sa.id = ? LIMIT 1`,
      [result.insertId]
    );

    await notifyAdmins({
      type: 'new_surat',
      title: `Pengajuan E-Surat baru · ${parsed.urgensi}`,
      message: `${req.user.nama} mengajukan ${serviceType.nama_layanan} (${nomorPengajuan}). Urgensi: ${parsed.urgensi}.`,
      link: `/admin/surat?applicationId=${result.insertId}`,
      entityType: 'surat_application',
      entityId: result.insertId,
    });

    return successResponse(res, {
      statusCode: 201,
      message: `Pengajuan surat berhasil dikirim dengan nomor ${nomorPengajuan}.`,
      data: formatSuratRow(createdRows[0]),
    });
  } catch (err) {
    next(err);
  }
}

async function updateSuratByUser(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [existingRows] = await pool.execute(
      'SELECT * FROM pengajuan_surat WHERE id = ? LIMIT 1',
      [id]
    );
    if (existingRows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Pengajuan surat tidak ditemukan.' });
    }

    const existing = existingRows[0];
    if (existing.id_pengguna !== req.user.id) {
      return errorResponse(res, { statusCode: 403, message: 'Anda tidak berhak mengubah pengajuan surat ini.' });
    }

    if (!['Diajukan', 'Perlu Perbaikan'].includes(existing.status)) {
      return errorResponse(res, {
        statusCode: 400,
        message: `Pengajuan dengan status "${existing.status}" tidak dapat diubah lagi oleh pemohon.`,
      });
    }

    const urgensi = suratUrgencySchema.parse(req.body.urgensi || existing.urgensi || 'Tidak mendesak');

    const rawFormData = req.body.data_formulir;
    const formData = typeof rawFormData === 'string'
      ? safeJsonParse(rawFormData, null)
      : rawFormData;

    if (!formData || typeof formData !== 'object') {
      return errorResponse(res, { statusCode: 400, message: 'Data formulir perbaikan wajib diisi.' });
    }

    const existingLampiranList = parseFileList(existing.daftar_lampiran);
    const retainedIndexesRaw = req.body.retained_lampiran_indexes;
    let retainedList = existingLampiranList;
    if (retainedIndexesRaw !== undefined) {
      const idxArr = safeJsonParse(retainedIndexesRaw, []);
      if (Array.isArray(idxArr)) {
        retainedList = existingLampiranList.filter((_, idx) => idxArr.includes(idx));
      }
    }

    const uploadedFiles = Array.isArray(req.files) && req.files.length > 0
      ? req.files
      : req.file
        ? [req.file]
        : [];
    const storedNewLampiran = uploadedFiles.length > 0
      ? await storeUploadedSuratDocuments(id, uploadedFiles, req.user.id, { forceFinal: true })
      : [];
    const combinedLampiran = [...retainedList, ...storedNewLampiran];
    const newLampiran = combinedLampiran.length > 0 ? JSON.stringify(combinedLampiran) : null;
    const nextStatus = existing.status === 'Perlu Perbaikan' ? 'Diajukan' : existing.status;

    await pool.execute(
      `UPDATE pengajuan_surat
       SET data_formulir = ?, daftar_lampiran = ?, status = ?, urgensi = ?
       WHERE id = ?`,
      [JSON.stringify(formData), newLampiran, nextStatus, urgensi, id]
    );

    await notifyAdmins({
      type: 'updated_surat',
      title: 'Perbaikan E-Surat dikirim',
      message: `${req.user.nama} mengirim pembaruan untuk pengajuan ${existing.nomor_pengajuan}.`,
      link: `/admin/surat?applicationId=${id}`,
      entityType: 'surat_application',
      entityId: id,
    });

    const [updated] = await pool.execute(
      `SELECT sa.*, st.nama_layanan, st.kategori AS kategori_layanan
       FROM pengajuan_surat sa
       JOIN jenis_layanan st ON st.id = sa.id_jenis_layanan
       WHERE sa.id = ? LIMIT 1`,
      [id]
    );

    return successResponse(res, {
      message: 'Pengajuan surat berhasil diperbarui.',
      data: formatSuratRow(updated[0], req.user.role === 'admin'),
    });
  } catch (err) {
    next(err);
  }
}

async function adminListSurat(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const status = (req.query.status || '').trim();
    const serviceTypeId = req.query.id_jenis_layanan ? Number(req.query.id_jenis_layanan) : null;
    const search = (req.query.search || '').trim();

    const conditions = [];
    const params = [];

    if (status) {
      conditions.push('sa.status = ?');
      params.push(status);
    }
    if (serviceTypeId) {
      conditions.push('sa.id_jenis_layanan = ?');
      params.push(serviceTypeId);
    }
    if (search) {
      conditions.push('(sa.nomor_pengajuan LIKE ? OR u.nama LIKE ? OR u.nik LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM pengajuan_surat sa
       JOIN pengguna u ON u.id = sa.id_pengguna
       ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT sa.*, st.nama_layanan, st.kategori AS kategori_layanan,
              u.nama AS pemohon_nama, u.nik AS pemohon_nik, u.no_hp AS pemohon_no_hp,
              proc.nama AS processed_by_nama
       FROM pengajuan_surat sa
       JOIN jenis_layanan st ON st.id = sa.id_jenis_layanan
       JOIN pengguna u ON u.id = sa.id_pengguna
       LEFT JOIN pengguna proc ON proc.id = sa.diproses_oleh
       ${whereClause}
       ORDER BY sa.diajukan_pada DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return successResponse(res, {
      message: 'Daftar pengajuan E-Surat berhasil diambil.',
      data: rows.map((row) => formatSuratRow(row, true)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function createOfficialSuratPdf(surat, createdBy = surat.diproses_oleh || null) {
  const templateName = SURAT_TEMPLATE_FILES[surat.kode_layanan];
  if (!templateName) throw new Error(`Template surat untuk layanan "${surat.nama_layanan}" belum tersedia.`);

  const templatePath = path.resolve(__dirname, '../../assets/surat-templates', templateName);
  if (!fs.existsSync(templatePath)) throw new Error(`Template surat tidak ditemukan: ${templateName}`);

  const outputDir = os.tmpdir();
  const resultName = `surat-${surat.id}-${Date.now()}.pdf`;
  const outputPath = path.join(outputDir, resultName);
  const payloadPath = path.join(os.tmpdir(), `surat-${surat.id}-${Date.now()}.json`);
  try {
    await fs.promises.writeFile(payloadPath, JSON.stringify({
      id: surat.id,
      template_code: surat.kode_layanan,
      nomor_surat: String(surat.id).padStart(3, '0'),
      nama: surat.nama,
      nik: surat.nik,
      alamat: surat.alamat,
      data_formulir: safeJsonParse(surat.data_formulir, {}),
      skema_formulir: safeJsonParse(surat.skema_formulir, []),
    }), 'utf8');

    const scriptPath = path.resolve(__dirname, '../../scripts/generateSuratPdf.ps1');
    try {
      await execFileAsync('powershell.exe', [
        '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath,
        '-TemplatePath', templatePath, '-OutputPath', outputPath, '-PayloadPath', payloadPath,
      ], { windowsHide: true, timeout: 90000, maxBuffer: 1024 * 1024 });
    } catch (execErr) {
      const msg = String(execErr?.stderr || execErr?.message || '');
      if (msg.includes('80070520') || msg.includes('000209FF-0000-0000-C000-000000000046')) {
        throw new Error(
          'Gagal membuka Microsoft Word COM (80070520: sesi logon Windows tidak aktif/kedaluwarsa). Tutup proses Node backend lama lalu jalankan ulang server backend dari terminal sesi Windows yang aktif.'
        );
      }
      throw execErr;
    }
    if (!fs.existsSync(outputPath)) throw new Error('Microsoft Word tidak menghasilkan PDF surat.');
    const content = await fs.promises.readFile(outputPath);
    const originalName = `Surat-${surat.id}-${surat.nomor_pengajuan}.pdf`;
    const [insert] = await pool.execute(
      `INSERT INTO dokumen_pengajuan_surat
        (id_pengajuan, nama_asli, tipe_mime, ukuran_file, data_file, adalah_draf, dibuat_oleh)
       VALUES (?, ?, 'application/pdf', ?, ?, 1, ?)`,
      [surat.id, originalName, content.length, content, createdBy]
    );
    return {
      path: null,
      storage: 'database',
      blob_id: insert.insertId,
      originalName,
      size: content.length,
      mimeType: 'application/pdf',
      draft: true,
    };
  } catch (err) {
    if (fs.existsSync(outputPath)) await fs.promises.unlink(outputPath).catch(() => {});
    throw err;
  } finally {
    if (fs.existsSync(payloadPath)) await fs.promises.unlink(payloadPath).catch(() => {});
  }
}

async function storeUploadedSuratDocuments(applicationId, files, userId, { forceFinal = false } = {}) {
  const stored = [];
  for (const file of files) {
    const content = file.buffer || await fs.promises.readFile(file.path);
    const originalName = file.originalname || file.filename || 'dokumen-surat';
    const mimeType = file.mimetype || 'application/octet-stream';
    const draft = forceFinal ? false : isDraftDocument({ originalName });
    const [insert] = await pool.execute(
      `INSERT INTO dokumen_pengajuan_surat
        (id_pengajuan, nama_asli, tipe_mime, ukuran_file, data_file, adalah_draf, dibuat_oleh)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [applicationId, originalName, mimeType, content.length, content, draft ? 1 : 0, userId]
    );
    stored.push({
      path: null,
      storage: 'database',
      blob_id: insert.insertId,
      originalName,
      size: content.length,
      mimeType,
      draft,
    });
  }
  return stored;
}

async function generateMissingApprovedSuratPdfs() {
  const [rows] = await pool.query(
    `SELECT sa.id, sa.id_pengguna, sa.nomor_pengajuan, sa.daftar_dokumen, sa.data_formulir, sa.diproses_oleh,
            st.kode_layanan, st.nama_layanan, st.skema_formulir, u.nama, u.nik, u.alamat
     FROM pengajuan_surat sa
     JOIN jenis_layanan st ON st.id = sa.id_jenis_layanan
     JOIN pengguna u ON u.id = sa.id_pengguna
     WHERE sa.status = 'Disetujui' AND COALESCE(JSON_LENGTH(sa.daftar_dokumen), 0) = 0
     ORDER BY sa.id ASC`
  );

  for (const surat of rows) {
    try {
      const generatedFile = await createOfficialSuratPdf(surat);
      await pool.execute(
        `UPDATE pengajuan_surat SET daftar_dokumen = ? WHERE id = ?`,
        [JSON.stringify([{ ...generatedFile, draft: true }]), surat.id]
      );
      console.log(`[E-Surat] Draf PDF untuk pengajuan ${surat.nomor_pengajuan} siap ditinjau admin.`);
    } catch (err) {
      console.error(`[E-Surat] Gagal membuat PDF untuk pengajuan ${surat.nomor_pengajuan}: ${err.message}`);
    }
  }
}

async function moveDraftOnlyCompletedSuratBackToReview() {
  const [rows] = await pool.query(
    `SELECT id, daftar_dokumen FROM pengajuan_surat WHERE status = 'Selesai' AND daftar_dokumen IS NOT NULL`
  );
  for (const row of rows) {
    const documents = parseFileList(row.daftar_dokumen);
    if (!documents.length || !documents.every(isDraftDocument)) continue;
    await pool.execute(
      `UPDATE pengajuan_surat SET status = 'Disetujui', daftar_dokumen = ? WHERE id = ?`,
      [JSON.stringify(documents.map((file) => ({ ...file, draft: true }))), row.id]
    );
    await pool.execute(
      `DELETE FROM notifikasi WHERE tipe_entitas = 'surat_application' AND id_entitas = ? AND tipe = 'surat_completed'`,
      [row.id]
    );
    console.log(`[E-Surat] Pengajuan ${row.id} dikembalikan ke tinjauan admin karena berkasnya masih draf.`);
  }
}

async function adminUpdateSuratStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const parsed = suratStatusSchema.parse(req.body);

    const [existingRows] = await pool.execute(
      `SELECT sa.id, sa.id_pengguna, sa.nomor_pengajuan, sa.status, sa.daftar_dokumen, sa.data_formulir,
              st.kode_layanan, st.nama_layanan, st.skema_formulir, u.nama, u.nik, u.alamat
       FROM pengajuan_surat sa
       JOIN jenis_layanan st ON st.id = sa.id_jenis_layanan
       JOIN pengguna u ON u.id = sa.id_pengguna
       WHERE sa.id = ? LIMIT 1`,
      [id]
    );
    if (existingRows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Pengajuan surat tidak ditemukan.' });
    }

    if (['Perlu Perbaikan', 'Ditolak'].includes(parsed.status) && (!parsed.catatan_admin || parsed.catatan_admin.trim().length < 3)) {
      return errorResponse(res, {
        statusCode: 400,
        message: 'Alasan minimal 3 karakter wajib diisi saat meminta perbaikan atau menolak pengajuan.',
      });
    }

    const storedDocuments = parseFileList(existingRows[0].daftar_dokumen);
    const finalDocuments = storedDocuments.filter((file) => !isDraftDocument(file));
    if (parsed.status === 'Selesai' && finalDocuments.length === 0) {
      return errorResponse(res, {
        statusCode: 400,
        message: 'Unggah surat yang sudah ditandatangani sebelum menandai pengajuan selesai.',
      });
    }

    let generatedFile = null;
    if (parsed.status === 'Disetujui' && !storedDocuments.some(isDraftDocument)) {
      generatedFile = { ...(await createOfficialSuratPdf(existingRows[0], req.user.id)), draft: true };
    }
    const nextStatus = parsed.status;
    const nextDocuments = generatedFile
      ? [...parseFileList(existingRows[0].daftar_dokumen), generatedFile]
      : parseFileList(existingRows[0].daftar_dokumen);

    await pool.execute(
      `UPDATE pengajuan_surat
       SET status = ?, catatan_admin = ?, diproses_oleh = ?, daftar_dokumen = ?
       WHERE id = ?`,
      [nextStatus, parsed.catatan_admin || null, req.user.id, JSON.stringify(nextDocuments), id]
    );

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'UPDATE_SURAT_STATUS',
      tabelTerkait: 'pengajuan_surat',
      recordId: id,
      deskripsi: generatedFile
        ? `Admin menyetujui pengajuan ${existingRows[0].nomor_pengajuan}; draf PDF dibuat untuk diperiksa dan ditandatangani sebelum dikirim kepada warga.`
        : `Admin mengubah status surat ${existingRows[0].nomor_pengajuan} dari "${existingRows[0].status}" menjadi "${nextStatus}".`,
    });

    if (nextStatus === 'Selesai' && existingRows[0].status !== 'Selesai') {
      await notifyUser({
        userId: existingRows[0].id_pengguna,
        type: 'surat_completed',
        title: 'E-Surat selesai diproses',
        message: `Pengajuan ${existingRows[0].nomor_pengajuan} telah selesai. Buka untuk melihat hasil layanan.`,
        link: `/user/e-surat?applicationId=${id}`,
        entityType: 'surat_application',
        entityId: id,
      });
    }

    if (nextStatus === 'Perlu Perbaikan') {
      await notifyUser({
        userId: existingRows[0].id_pengguna,
        type: 'surat_revision',
        title: 'Pengajuan E-Surat perlu diperbaiki',
        message: parsed.catatan_admin,
        link: `/user/e-surat?applicationId=${id}&action=edit`,
        entityType: 'surat_application',
        entityId: id,
      });
    }

    const [updated] = await pool.execute(
      `SELECT sa.*, st.nama_layanan, st.kategori AS kategori_layanan,
              u.nama AS pemohon_nama, u.nik AS pemohon_nik, proc.nama AS processed_by_nama
       FROM pengajuan_surat sa
       JOIN jenis_layanan st ON st.id = sa.id_jenis_layanan
       JOIN pengguna u ON u.id = sa.id_pengguna
       LEFT JOIN pengguna proc ON proc.id = sa.diproses_oleh
       WHERE sa.id = ? LIMIT 1`,
      [id]
    );

    return successResponse(res, {
      message: generatedFile
        ? 'Pengajuan disetujui. Draf PDF dibuat untuk diperiksa dan ditandatangani admin; warga belum dapat mengunduhnya.'
        : `Status pengajuan berhasil diperbarui menjadi ${nextStatus}.`,
      data: formatSuratRow(updated[0], true),
    });
  } catch (err) {
    next(err);
  }
}

async function adminUploadSuratDocument(req, res, next) {
  let uploadedFiles = [];
  try {
    const id = Number(req.params.id);
    uploadedFiles = Array.isArray(req.files) && req.files.length > 0
      ? req.files
      : req.file
        ? [req.file]
        : [];

    if (uploadedFiles.length === 0) {
      return errorResponse(res, { statusCode: 400, message: 'Minimal satu file dokumen hasil layanan wajib diunggah.' });
    }

    const [existingRows] = await pool.execute(
      'SELECT id, id_pengguna, nomor_pengajuan, status, daftar_dokumen FROM pengajuan_surat WHERE id = ? LIMIT 1',
      [id]
    );
    if (existingRows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Pengajuan surat tidak ditemukan.' });
    }

    const existingDocs = req.body.mode === 'replace'
      ? []
      : parseFileList(existingRows[0].daftar_dokumen).filter((file) => !isDraftDocument(file));
    if (existingDocs.length === 0 && uploadedFiles.every((file) => isDraftDocument({ originalName: file.originalname }))) {
      return errorResponse(res, { statusCode: 400, message: 'Unggah dokumen final bertanda tangan, bukan draf surat.' });
    }
    const storedUploads = await storeUploadedSuratDocuments(id, uploadedFiles, req.user.id);
    const combinedDocs = [...existingDocs, ...storedUploads];
    const docPath = JSON.stringify(combinedDocs);
    const nextStatus = req.body.mark_completed === 'false' ? existingRows[0].status : 'Selesai';

    await pool.execute(
      `UPDATE pengajuan_surat
       SET daftar_dokumen = ?, status = ?, diproses_oleh = ?
       WHERE id = ?`,
      [docPath, nextStatus, req.user.id, id]
    );

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'UPLOAD_SURAT_DOCUMENT',
      tabelTerkait: 'pengajuan_surat',
      recordId: id,
      deskripsi: `Admin mengunggah ${uploadedFiles.length} dokumen hasil layanan untuk pengajuan ${existingRows[0].nomor_pengajuan}.`,
    });

    if (nextStatus === 'Selesai' && existingRows[0].status !== 'Selesai') {
      await notifyUser({
        userId: existingRows[0].id_pengguna,
        type: 'surat_completed',
        title: 'E-Surat selesai diproses',
        message: `Hasil pengajuan ${existingRows[0].nomor_pengajuan} sudah tersedia untuk diunduh.`,
        link: `/user/e-surat?applicationId=${id}`,
        entityType: 'surat_application',
        entityId: id,
      });
    }

    return successResponse(res, {
      message: `${uploadedFiles.length} dokumen hasil layanan berhasil diunggah.`,
      data: {
        id,
        daftar_dokumen: docPath,
        document_files: combinedDocs.map((f, idx) => ({ index: idx, originalName: f.originalName, size: f.size })),
        status: nextStatus,
      },
    });
  } catch (err) {
    next(err);
  } finally {
    await Promise.all(uploadedFiles.map((file) => file.path ? fs.promises.unlink(file.path).catch(() => {}) : Promise.resolve()));
  }
}

async function downloadSuratFile(req, res, next) {
  try {
    const id = Number(req.params.id);
    const kind = req.params.kind; // 'lampiran' | 'document'
    const fileIndex = Math.max(0, parseInt(req.query.index, 10) || 0);

    const [rows] = await pool.execute(
      'SELECT id, id_pengguna, status, daftar_lampiran, daftar_dokumen, nomor_pengajuan FROM pengajuan_surat WHERE id = ? LIMIT 1',
      [id]
    );
    if (rows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Pengajuan surat tidak ditemukan.' });
    }

    const surat = rows[0];
    if (req.user.role !== 'admin' && surat.id_pengguna !== req.user.id) {
      return errorResponse(res, { statusCode: 403, message: 'Anda tidak berhak mengunduh dokumen ini.' });
    }
    if (kind === 'document' && req.user.role !== 'admin' && surat.status !== 'Selesai') {
      return errorResponse(res, { statusCode: 404, message: 'Surat resmi belum tersedia untuk diunduh.' });
    }

    const rawValue = kind === 'lampiran' ? surat.daftar_lampiran : surat.daftar_dokumen;
    const storedFiles = parseFileList(rawValue);
    const fileList = kind === 'document' && req.user.role !== 'admin'
      ? storedFiles.filter((file) => !isDraftDocument(file))
      : storedFiles;
    const entry = fileList[fileIndex];
    if (!entry) {
      return errorResponse(res, { statusCode: 404, message: 'File dokumen tidak tersedia.' });
    }

    if (entry.storage === 'database' && entry.blob_id) {
      const [documentRows] = await pool.execute(
        `SELECT nama_asli, tipe_mime, data_file
         FROM dokumen_pengajuan_surat WHERE id = ? AND id_pengajuan = ? LIMIT 1`,
        [entry.blob_id, id]
      );
      if (!documentRows.length) {
        return errorResponse(res, { statusCode: 404, message: 'File surat tidak ditemukan di database.' });
      }
      const document = documentRows[0];
      return res
        .type(document.tipe_mime || 'application/octet-stream')
        .attachment(entry.originalName || document.nama_asli)
        .send(document.data_file);
    }

    const fullPath = resolvePrivateFile(entry.path);
    if (!fullPath || !fs.existsSync(fullPath)) {
      return errorResponse(res, { statusCode: 404, message: 'File dokumen tidak ditemukan di server.' });
    }

    return res.download(fullPath, entry.originalName);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listServiceTypes,
  listUserSurat,
  getSuratDetail,
  createSurat,
  updateSuratByUser,
  adminListSurat,
  adminUpdateSuratStatus,
  adminUploadSuratDocument,
  downloadSuratFile,
  createOfficialSuratPdf,
  generateMissingApprovedSuratPdfs,
  moveDraftOnlyCompletedSuratBackToReview,
};

