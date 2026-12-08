const fs = require('fs');
const path = require('path');
const { pool } = require('../config/database');
const { suratCreateSchema, suratStatusSchema, suratUrgencySchema } = require('../validators/schemas');
const { successResponse, errorResponse, parsePagination } = require('../utils/apiResponse');
const { safeJsonParse } = require('../utils/slugify');
const { recordAuditLog } = require('../utils/auditLogger');
const { notifyAdmins, notifyUser } = require('../utils/notifications');
const { toPrivateUploadPath, resolvePrivateFile } = require('../middlewares/upload');
const { getTemplateSpec, getAdditionalFormFields, prepareOfficialLetter, generateOfficialLetterPdf } = require('../services/officialLetterGenerator');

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
          if (item && item.path) {
            return {
              path: item.path,
              originalName: item.originalName || path.basename(item.path),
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

function formatServiceType(row) {
  const currentSchema = safeJsonParse(row.form_schema, []);
  const knownFields = new Set(currentSchema.map((field) => field.name));
  const officialFields = getAdditionalFormFields(row.kode_layanan)
    .filter((field) => !knownFields.has(field.name));
  return {
    ...row,
    persyaratan: safeJsonParse(row.persyaratan, []),
    form_schema: [...currentSchema, ...officialFields],
    template_available: Boolean(getTemplateSpec(row.kode_layanan)),
  };
}

function formatSuratRow(row) {
  const { generated_document_path: generatedDocumentPath, ...safeRow } = row;
  const lampiranList = parseFileList(row.lampiran_path);
  const documentList = parseFileList(row.document_path);
  return {
    ...safeRow,
    draft_document_available: Boolean(generatedDocumentPath),
    template_available: Boolean(getTemplateSpec(row.kode_layanan)),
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
      data: rows.map(formatSuratRow),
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
      `SELECT sa.*, st.kode_layanan, st.nama_layanan, st.kategori AS kategori_layanan, st.persyaratan, st.form_schema,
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
      data: formatSuratRow(surat),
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
    const lampiranPath = uploadedFiles.length > 0
      ? JSON.stringify(serializeUploadedFiles(uploadedFiles, 'surat_lampiran'))
      : null;

    const [result] = await pool.execute(
      `INSERT INTO surat_applications (nomor_pengajuan, user_id, service_type_id, form_data, lampiran_path, status, urgensi)
       VALUES (?, ?, ?, ?, ?, 'Diajukan', ?)`,
      [nomorPengajuan, req.user.id, serviceType.id, JSON.stringify(formData), lampiranPath, parsed.urgensi]
    );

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
    const combinedLampiran = [...retainedList, ...serializeUploadedFiles(uploadedFiles, 'surat_lampiran')];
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
      data: formatSuratRow(updated[0]),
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
      `SELECT sa.*, st.kode_layanan, st.nama_layanan, st.kategori AS kategori_layanan,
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
      data: rows.map(formatSuratRow),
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

async function adminUpdateSuratStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const parsed = suratStatusSchema.parse(req.body);

    const [existingRows] = await pool.execute(
      `SELECT sa.*, st.kode_layanan, st.nama_layanan,
              u.nama AS pemohon_nama, u.nik AS pemohon_nik, u.alamat AS pemohon_alamat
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

    const existing = existingRows[0];
    let generatedDocumentPath = existing.generated_document_path || null;
    let generatedDraft = null;

    if (parsed.status === 'Disetujui') {
      const application = {
        ...existing,
        form_data: safeJsonParse(existing.form_data, {}),
        pemohon_nama: existing.pemohon_nama,
        pemohon_nik: existing.pemohon_nik,
      };
      const service = { kode_layanan: existing.kode_layanan, nama_layanan: existing.nama_layanan };
      const prepared = prepareOfficialLetter({
        application,
        service,
        user: { nama: existing.pemohon_nama, nik: existing.pemohon_nik, alamat: existing.pemohon_alamat },
      });
      if (prepared?.missing.length) {
        return errorResponse(res, {
          statusCode: 400,
          message: `Data untuk mengisi template surat belum lengkap: ${prepared.missing.map((field) => field.replace(/_/g, ' ')).join(', ')}. Minta warga melengkapi data sebelum menyetujui pengajuan.`,
        });
      }
      const draft = await generateOfficialLetterPdf({
        application,
        service,
        user: { nama: existing.pemohon_nama, nik: existing.pemohon_nik, alamat: existing.pemohon_alamat },
        outputFilename: `draft-surat-${id}-${Date.now()}.pdf`,
      });
      generatedDraft = draft;
      generatedDocumentPath = draft?.path || null;
    } else if (['Diajukan', 'Perlu Perbaikan', 'Ditolak'].includes(parsed.status)) {
      generatedDocumentPath = null;
    }

    await pool.execute(
      `UPDATE surat_applications
       SET status = ?, catatan_admin = ?, processed_by = ?, generated_document_path = ?
       WHERE id = ?`,
      [parsed.status, parsed.catatan_admin || null, req.user.id, generatedDocumentPath, id]
    );

    await recordAuditLog({
      userId: req.user.id,
      aktivitas: 'UPDATE_SURAT_STATUS',
      tabelTerkait: 'surat_applications',
      recordId: id,
      deskripsi: `Admin mengubah status surat ${existingRows[0].nomor_pengajuan} dari "${existingRows[0].status}" menjadi "${parsed.status}".`,
    });

    if (parsed.status === 'Selesai' && existingRows[0].status !== 'Selesai') {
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

    if (parsed.status === 'Perlu Perbaikan') {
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
      message: generatedDraft
        ? `Status pengajuan berhasil diperbarui menjadi ${parsed.status}. Draf PDF surat resmi sudah dibuat untuk dicetak dan ditandatangani.`
        : `Status pengajuan berhasil diperbarui menjadi ${parsed.status}.${parsed.status === 'Disetujui' ? ' Template resmi belum tersedia untuk jenis layanan ini; unggah dokumen hasil secara manual.' : ''}`,
      data: formatSuratRow(updated[0]),
    });
  } catch (err) {
    next(err);
  }
}

async function adminUploadSuratDocument(req, res, next) {
  try {
    const id = Number(req.params.id);
    const uploadedFiles = Array.isArray(req.files) && req.files.length > 0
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

    const existingDocs = req.body.mode === 'replace' ? [] : parseFileList(existingRows[0].document_path);
    const combinedDocs = [...existingDocs, ...serializeUploadedFiles(uploadedFiles, 'surat_hasil')];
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
  }
}

async function adminDownloadGeneratedSuratDraft(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [rows] = await pool.execute(
      'SELECT nomor_pengajuan, generated_document_path FROM surat_applications WHERE id = ? LIMIT 1',
      [id]
    );
    if (rows.length === 0 || !rows[0].generated_document_path) {
      return errorResponse(res, { statusCode: 404, message: 'Draf PDF template belum tersedia untuk pengajuan ini.' });
    }

    const fullPath = resolvePrivateFile(rows[0].generated_document_path);
    if (!fullPath || !fs.existsSync(fullPath)) {
      return errorResponse(res, { statusCode: 404, message: 'Berkas draf PDF tidak ditemukan di server.' });
    }

    const safeNumber = String(rows[0].nomor_pengajuan || id).replace(/[^a-zA-Z0-9-]/g, '-');
    return res.download(fullPath, `Draft-Surat-${safeNumber}.pdf`);
  } catch (err) {
    next(err);
  }
}

async function downloadSuratFile(req, res, next) {
  try {
    const id = Number(req.params.id);
    const kind = req.params.kind; // 'lampiran' | 'document'
    const fileIndex = Math.max(0, parseInt(req.query.index, 10) || 0);

    const [rows] = await pool.execute(
      'SELECT id, user_id, lampiran_path, document_path, nomor_pengajuan FROM surat_applications WHERE id = ? LIMIT 1',
      [id]
    );
    if (rows.length === 0) {
      return errorResponse(res, { statusCode: 404, message: 'Pengajuan surat tidak ditemukan.' });
    }

    const surat = rows[0];
    if (req.user.role !== 'admin' && surat.user_id !== req.user.id) {
      return errorResponse(res, { statusCode: 403, message: 'Anda tidak berhak mengunduh dokumen ini.' });
    }

    const rawValue = kind === 'lampiran' ? surat.lampiran_path : surat.document_path;
    const fileList = parseFileList(rawValue);
    const entry = fileList[fileIndex];
    if (!entry) {
      return errorResponse(res, { statusCode: 404, message: 'File dokumen tidak tersedia.' });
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
  adminDownloadGeneratedSuratDraft,
  downloadSuratFile,
};

