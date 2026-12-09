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
    form_schema: safeJsonParse(row.form_schema, []),
  };
}

function formatSuratRow(row, includeDrafts = false) {
  const lampiranList = parseFileList(row.lampiran_path);
  const storedDocuments = parseFileList(row.document_path);
  const documentList = includeDrafts
    ? storedDocuments.map((file) => ({ ...file, draft: isDraftDocument(file) }))
    : row.status === 'Selesai'
      ? storedDocuments.filter((file) => !isDraftDocument(file))
      : [];
  return {
    ...row,
    form_data: safeJsonParse(row.form_data, {}),
    persyaratan: row.persyaratan ? safeJsonParse(row.persyaratan, []) : undefined,
    form_schema: row.form_schema ? safeJsonParse(row.form_schema, []) : undefined,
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
    `SELECT COUNT(*) AS cnt FROM surat_applications WHERE nomor_pengajuan LIKE ?`,
    [`${prefix}%`]
  );
  const seq = String(rows[0].cnt + 1).padStart(4, '0');
  const randomTail = Math.floor(100 + Math.random() * 900);
  return `${prefix}${seq}-${randomTail}`;
}

async function listServiceTypes(req, res, next) {
  try {
    const kategori = (req.query.kategori || '').trim();
    const conditions = ['is_active = 1'];
    const params = [];

    if (kategori) {
      conditions.push('kategori = ?');
      params.push(kategori);
    }

    const [rows] = await pool.execute(
      `SELECT * FROM service_types WHERE ${conditions.join(' AND ')} ORDER BY id ASC`,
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

    const conditions = ['sa.user_id = ?'];
    const params = [req.user.id];

    if (status) {
      conditions.push('sa.status = ?');
      params.push(status);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM surat_applications sa ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT sa.*, st.nama_layanan, st.kategori AS kategori_layanan, st.kode_layanan,
              proc.nama AS processed_by_nama
       FROM surat_applications sa
       JOIN service_types st ON st.id = sa.service_type_id
       LEFT JOIN users proc ON proc.id = sa.processed_by
       ${whereClause}
       ORDER BY sa.submitted_at DESC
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
      `SELECT sa.*, st.nama_layanan, st.kategori AS kategori_layanan, st.persyaratan, st.form_schema,
              u.nik AS pemohon_nik, u.nama AS pemohon_nama, u.no_hp AS pemohon_no_hp, u.alamat AS pemohon_alamat,
              proc.nama AS processed_by_nama
       FROM surat_applications sa
       JOIN service_types st ON st.id = sa.service_type_id
       JOIN users u ON u.id = sa.user_id
       LEFT JOIN users proc ON proc.id = sa.processed_by
       WHERE sa.id = ? LIMIT 1`,
      [id]
    );

    if (rows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Pengajuan surat tidak ditemukan.' });
    }

    const surat = rows[0];
    if (req.user.role !== 'admin' && surat.user_id !== req.user.id) {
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
    const formData = typeof parsed.form_data === 'string'
      ? safeJsonParse(parsed.form_data, null)
      : parsed.form_data;

    if (!formData || typeof formData !== 'object' || Array.isArray(formData)) {
      return errorResponse(res, { statusCode: 400, message: 'Format data formulir surat tidak valid.' });
    }

    const [serviceRows] = await pool.execute(
      'SELECT * FROM service_types WHERE id = ? AND is_active = 1 LIMIT 1',
      [parsed.service_type_id]
    );
    if (serviceRows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Jenis layanan surat tidak ditemukan atau tidak aktif.' });
    }

    const serviceType = formatServiceType(serviceRows[0]);
    for (const field of serviceType.form_schema) {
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
      `INSERT INTO surat_applications (nomor_pengajuan, user_id, service_type_id, form_data, lampiran_path, status, urgensi)
       VALUES (?, ?, ?, ?, NULL, 'Diajukan', ?)`,
      [nomorPengajuan, req.user.id, serviceType.id, JSON.stringify(formData), parsed.urgensi]
    );

    if (uploadedFiles.length > 0) {
      const storedAttachments = await storeUploadedSuratDocuments(result.insertId, uploadedFiles, req.user.id, { forceFinal: true });
      await pool.execute(
        'UPDATE surat_applications SET lampiran_path = ? WHERE id = ?',
        [JSON.stringify(storedAttachments), result.insertId]
      );
    }

    const [createdRows] = await pool.execute(
      `SELECT sa.*, st.nama_layanan, st.kategori AS kategori_layanan
       FROM surat_applications sa
       JOIN service_types st ON st.id = sa.service_type_id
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
      'SELECT * FROM surat_applications WHERE id = ? LIMIT 1',
      [id]
    );
    if (existingRows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Pengajuan surat tidak ditemukan.' });
    }

    const existing = existingRows[0];
    if (existing.user_id !== req.user.id) {
      return errorResponse(res, { statusCode: 403, message: 'Anda tidak berhak mengubah pengajuan surat ini.' });
    }

    if (!['Diajukan', 'Perlu Perbaikan'].includes(existing.status)) {
      return errorResponse(res, {
        statusCode: 400,
        message: `Pengajuan dengan status "${existing.status}" tidak dapat diubah lagi oleh pemohon.`,
      });
    }

    const urgensi = suratUrgencySchema.parse(req.body.urgensi || existing.urgensi || 'Tidak mendesak');

    const rawFormData = req.body.form_data;
    const formData = typeof rawFormData === 'string'
      ? safeJsonParse(rawFormData, null)
      : rawFormData;

    if (!formData || typeof formData !== 'object') {
      return errorResponse(res, { statusCode: 400, message: 'Data formulir perbaikan wajib diisi.' });
    }

    const existingLampiranList = parseFileList(existing.lampiran_path);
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
      `UPDATE surat_applications
       SET form_data = ?, lampiran_path = ?, status = ?, urgensi = ?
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
       FROM surat_applications sa
       JOIN service_types st ON st.id = sa.service_type_id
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
    const serviceTypeId = req.query.service_type_id ? Number(req.query.service_type_id) : null;
    const search = (req.query.search || '').trim();

    const conditions = [];
    const params = [];

    if (status) {
      conditions.push('sa.status = ?');
      params.push(status);
    }
    if (serviceTypeId) {
      conditions.push('sa.service_type_id = ?');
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
       FROM surat_applications sa
       JOIN users u ON u.id = sa.user_id
       ${whereClause}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT sa.*, st.nama_layanan, st.kategori AS kategori_layanan,
              u.nama AS pemohon_nama, u.nik AS pemohon_nik, u.no_hp AS pemohon_no_hp,
              proc.nama AS processed_by_nama
       FROM surat_applications sa
       JOIN service_types st ON st.id = sa.service_type_id
       JOIN users u ON u.id = sa.user_id
       LEFT JOIN users proc ON proc.id = sa.processed_by
       ${whereClause}
       ORDER BY sa.submitted_at DESC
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

async function createOfficialSuratPdf(surat, createdBy = surat.processed_by || null) {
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
      form_data: safeJsonParse(surat.form_data, {}),
      form_schema: safeJsonParse(surat.form_schema, []),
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
      `INSERT INTO surat_application_documents
        (application_id, original_name, mime_type, file_size, file_data, is_draft, created_by)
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
      `INSERT INTO surat_application_documents
        (application_id, original_name, mime_type, file_size, file_data, is_draft, created_by)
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
    `SELECT sa.id, sa.user_id, sa.nomor_pengajuan, sa.document_path, sa.form_data, sa.processed_by,
            st.kode_layanan, st.nama_layanan, st.form_schema, u.nama, u.nik, u.alamat
     FROM surat_applications sa
     JOIN service_types st ON st.id = sa.service_type_id
     JOIN users u ON u.id = sa.user_id
     WHERE sa.status = 'Disetujui' AND COALESCE(JSON_LENGTH(sa.document_path), 0) = 0
     ORDER BY sa.id ASC`
  );

  for (const surat of rows) {
    try {
      const generatedFile = await createOfficialSuratPdf(surat);
      await pool.execute(
        `UPDATE surat_applications SET document_path = ? WHERE id = ?`,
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
    `SELECT id, document_path FROM surat_applications WHERE status = 'Selesai' AND document_path IS NOT NULL`
  );
  for (const row of rows) {
    const documents = parseFileList(row.document_path);
    if (!documents.length || !documents.every(isDraftDocument)) continue;
    await pool.execute(
      `UPDATE surat_applications SET status = 'Disetujui', document_path = ? WHERE id = ?`,
      [JSON.stringify(documents.map((file) => ({ ...file, draft: true }))), row.id]
    );
    await pool.execute(
      `DELETE FROM notifications WHERE entity_type = 'surat_application' AND entity_id = ? AND type = 'surat_completed'`,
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
      `SELECT sa.id, sa.user_id, sa.nomor_pengajuan, sa.status, sa.document_path, sa.form_data,
              st.kode_layanan, st.nama_layanan, st.form_schema, u.nama, u.nik, u.alamat
       FROM surat_applications sa
       JOIN service_types st ON st.id = sa.service_type_id
       JOIN users u ON u.id = sa.user_id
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

    const storedDocuments = parseFileList(existingRows[0].document_path);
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
      ? [...parseFileList(existingRows[0].document_path), generatedFile]
      : parseFileList(existingRows[0].document_path);

    await pool.execute(
      `UPDATE surat_applications
       SET status = ?, catatan_admin = ?, processed_by = ?, document_path = ?
       WHERE id = ?`,
      [nextStatus, parsed.catatan_admin || null, req.user.id, JSON.stringify(nextDocuments), id]
    );

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'UPDATE_SURAT_STATUS',
      tabelTerkait: 'surat_applications',
      recordId: id,
      deskripsi: generatedFile
        ? `Admin menyetujui pengajuan ${existingRows[0].nomor_pengajuan}; draf PDF dibuat untuk diperiksa dan ditandatangani sebelum dikirim kepada warga.`
        : `Admin mengubah status surat ${existingRows[0].nomor_pengajuan} dari "${existingRows[0].status}" menjadi "${nextStatus}".`,
    });

    if (nextStatus === 'Selesai' && existingRows[0].status !== 'Selesai') {
      await notifyUser({
        userId: existingRows[0].user_id,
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
        userId: existingRows[0].user_id,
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
       FROM surat_applications sa
       JOIN service_types st ON st.id = sa.service_type_id
       JOIN users u ON u.id = sa.user_id
       LEFT JOIN users proc ON proc.id = sa.processed_by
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
      'SELECT id, user_id, nomor_pengajuan, status, document_path FROM surat_applications WHERE id = ? LIMIT 1',
      [id]
    );
    if (existingRows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Pengajuan surat tidak ditemukan.' });
    }

    const existingDocs = req.body.mode === 'replace'
      ? []
      : parseFileList(existingRows[0].document_path).filter((file) => !isDraftDocument(file));
    if (existingDocs.length === 0 && uploadedFiles.every((file) => isDraftDocument({ originalName: file.originalname }))) {
      return errorResponse(res, { statusCode: 400, message: 'Unggah dokumen final bertanda tangan, bukan draf surat.' });
    }
    const storedUploads = await storeUploadedSuratDocuments(id, uploadedFiles, req.user.id);
    const combinedDocs = [...existingDocs, ...storedUploads];
    const docPath = JSON.stringify(combinedDocs);
    const nextStatus = req.body.mark_completed === 'false' ? existingRows[0].status : 'Selesai';

    await pool.execute(
      `UPDATE surat_applications
       SET document_path = ?, status = ?, processed_by = ?
       WHERE id = ?`,
      [docPath, nextStatus, req.user.id, id]
    );

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'UPLOAD_SURAT_DOCUMENT',
      tabelTerkait: 'surat_applications',
      recordId: id,
      deskripsi: `Admin mengunggah ${uploadedFiles.length} dokumen hasil layanan untuk pengajuan ${existingRows[0].nomor_pengajuan}.`,
    });

    if (nextStatus === 'Selesai' && existingRows[0].status !== 'Selesai') {
      await notifyUser({
        userId: existingRows[0].user_id,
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
        document_path: docPath,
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
      'SELECT id, user_id, status, lampiran_path, document_path, nomor_pengajuan FROM surat_applications WHERE id = ? LIMIT 1',
      [id]
    );
    if (rows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Pengajuan surat tidak ditemukan.' });
    }

    const surat = rows[0];
    if (req.user.role !== 'admin' && surat.user_id !== req.user.id) {
      return errorResponse(res, { statusCode: 403, message: 'Anda tidak berhak mengunduh dokumen ini.' });
    }
    if (kind === 'document' && req.user.role !== 'admin' && surat.status !== 'Selesai') {
      return errorResponse(res, { statusCode: 404, message: 'Surat resmi belum tersedia untuk diunduh.' });
    }

    const rawValue = kind === 'lampiran' ? surat.lampiran_path : surat.document_path;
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
        `SELECT original_name, mime_type, file_data
         FROM surat_application_documents WHERE id = ? AND application_id = ? LIMIT 1`,
        [entry.blob_id, id]
      );
      if (!documentRows.length) {
        return errorResponse(res, { statusCode: 404, message: 'File surat tidak ditemukan di database.' });
      }
      const document = documentRows[0];
      return res
        .type(document.mime_type || 'application/octet-stream')
        .attachment(entry.originalName || document.original_name)
        .send(document.file_data);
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

