const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { DIRECTORIES } = require('../middlewares/upload');

const execFileAsync = promisify(execFile);
const TEMPLATE_ROOT = path.resolve(__dirname, '../../templates/official');
const GENERATOR_SCRIPT = path.resolve(__dirname, '../../scripts/generate-official-letter.ps1');

const templateSpecs = {
  'SK-TIDAK-MAMPU': {
    file: 'SURAT KET TIDAK MAMPU.doc',
    fields: ['tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'status_perkawinan', 'dusun', 'rt', 'rw'],
    values: (f, u, n, t) => [n, u.nama, birth(f), f.jenis_kelamin, f.status_perkawinan, f.pekerjaan, u.nik, addressPart(f, u, 'dusun'), addressPart(f, u, 'rt'), addressPart(f, u, 'rw'), t.issueDate],
  },
  'SK-KELAKUAN-BAIK': {
    file: 'SURAT KETERANGAN KELAKUAN BAIK.doc',
    fields: ['tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'agama', 'status_perkawinan', 'no_kk', 'dusun', 'rt', 'rw'],
    values: (f, u, n, t) => [u.nama, birth(f), f.jenis_kelamin, f.agama, f.pekerjaan, f.status_perkawinan, u.nik, f.no_kk, addressPart(f, u, 'dusun'), addressPart(f, u, 'rt'), addressPart(f, u, 'rw'), f.keperluan, t.issueDate],
  },
  'SP-SKCK': {
    file: 'SURAT KETERANGAN KELAKUAN BAIK.doc',
    fields: ['tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'agama', 'status_perkawinan', 'no_kk', 'dusun', 'rt', 'rw'],
    values: (f, u, n, t) => [u.nama, birth(f), f.jenis_kelamin, f.agama, f.pekerjaan, f.status_perkawinan, u.nik, f.no_kk, addressPart(f, u, 'dusun'), addressPart(f, u, 'rt'), addressPart(f, u, 'rw'), f.keperluan, t.issueDate],
  },
  'SK-DOMISILI-PERORANGAN': {
    file: 'SURAT KETERANGAN DOMISILI.doc',
    fields: ['tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'pekerjaan', 'status_perkawinan', 'dusun', 'rt', 'rw'],
    values: (f, u, n, t) => [u.nama, birth(f), f.jenis_kelamin, f.pekerjaan, f.status_perkawinan, u.nik, addressPart(f, u, 'dusun'), addressPart(f, u, 'rt'), addressPart(f, u, 'rw'), t.issueDate],
  },
  'SK-IZIN-USAHA': {
    file: 'SURAT KETERANGAN USAHA.docx',
    fields: ['tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'agama', 'pekerjaan', 'status_perkawinan', 'dusun', 'rt', 'rw'],
    values: (f, u, n, t) => [n, u.nama, birth(f), f.jenis_kelamin, f.agama, f.pekerjaan, f.status_perkawinan, u.nik, addressPart(f, u, 'dusun'), addressPart(f, u, 'rt'), addressPart(f, u, 'rw'), [f.jenis_usaha, f.nama_usaha].filter(Boolean).join(' '), t.issueDate],
  },
  'SK-KEHILANGAN': {
    file: 'SURAT KETERANGAN HILANG.doc',
    fields: ['tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'agama', 'pekerjaan', 'status_perkawinan', 'dusun', 'rt', 'rw', 'jenis_nomor'],
    values: (f, u, n, t) => [u.nama, birth(f), f.jenis_kelamin, f.agama, f.pekerjaan, f.status_perkawinan, u.nik, addressPart(f, u, 'dusun'), addressPart(f, u, 'rt'), addressPart(f, u, 'rw'), f.barang_hilang, f.jenis_nomor, t.issueDate],
  },
  'SK-KERJA-LUAR-DAERAH': {
    file: 'SURAT KETERANGAN JALAN BEPERGIAN LUAR KOTA.doc',
    fields: ['tempat_lahir', 'tanggal_lahir', 'agama', 'pekerjaan', 'dusun', 'rt', 'rw', 'transportasi', 'keperluan'],
    values: (f, u, n, t) => [u.nama, birth(f), f.pekerjaan, addressPart(f, u, 'dusun'), addressPart(f, u, 'rt'), addressPart(f, u, 'rw'), f.daerah_tujuan, f.transportasi, f.keperluan || workPurpose(f), t.issueDate],
  },
  'SK-BEDA-IDENTITAS': {
    file: 'SURAT KETERANGAN SATU NAMA.doc',
    fields: ['tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'agama', 'pekerjaan', 'status_perkawinan', 'dusun', 'rt', 'rw', 'nama_pembanding', 'nomor_dokumen'],
    values: (f, u, n, t) => [u.nama, birth(f), f.jenis_kelamin, f.agama, f.pekerjaan, f.status_perkawinan, u.nik, addressPart(f, u, 'dusun'), addressPart(f, u, 'rt'), addressPart(f, u, 'rw'), f.nama_pembanding, f.dokumen_2, f.nomor_dokumen, t.issueDate],
  },
  'SK-KEMATIAN': {
    file: 'SURAT KETERANGAN KEMATIAN.doc',
    fields: ['tempat_lahir_almarhum', 'tanggal_lahir_almarhum', 'jenis_kelamin_almarhum', 'pekerjaan_almarhum', 'dusun_almarhum', 'rt_almarhum', 'rw_almarhum'],
    values: (f, u, n, t) => [n, f.nama_almarhum, birth(f, '_almarhum'), f.jenis_kelamin_almarhum, f.pekerjaan_almarhum, f.nik_almarhum, addressPart(f, u, 'dusun_almarhum'), addressPart(f, u, 'rt_almarhum'), addressPart(f, u, 'rw_almarhum'), weekday(f.tanggal_meninggal), fullDate(f.tanggal_meninggal), t.issueDate],
  },
  'SK-KELAHIRAN': {
    file: 'SURAT KETERANGAN LAHIR.doc',
    fields: ['nama_ayah', 'nama_ibu'],
    values: (f, u, n, t) => [f.nama_bayi, `${f.tempat_lahir || ''}${f.tempat_lahir && f.tanggal_lahir ? ', ' : ''}${fullDate(f.tanggal_lahir)}`, f.jenis_kelamin, null, null, null, null, addressPart(f, u, 'dusun'), addressPart(f, u, 'rt'), addressPart(f, u, 'rw'), fullDate(f.tanggal_lahir), f.nama_ayah, f.nama_ibu, t.issueDate],
  },
  'SP-KTP': {
    file: 'SURAT KETERANGAN KTP SEMENTARA.doc',
    fields: ['tempat_lahir', 'tanggal_lahir', 'jenis_kelamin', 'agama', 'pekerjaan', 'status_perkawinan', 'dusun', 'rt', 'rw'],
    values: (f, u, n, t) => [u.nama, birth(f), f.jenis_kelamin, f.agama, f.pekerjaan, f.status_perkawinan, u.nik, addressPart(f, u, 'dusun'), addressPart(f, u, 'rt'), addressPart(f, u, 'rw'), t.issueDate],
  },
  'SK-PINDAH-KELUAR': {
    file: 'SURAT PENGANTAR PINDAH.doc',
    fields: ['no_kk', 'nama_kepala_keluarga', 'dusun', 'rt', 'rw', 'dusun_tujuan', 'rt_tujuan', 'rw_tujuan', 'desa_tujuan'],
    values: (f, u, n, t) => [n, u.nik, u.nama, f.no_kk, f.nama_kepala_keluarga, addressPart(f, u, 'dusun'), addressPart(f, u, 'rt'), addressPart(f, u, 'rw'), f.dusun_tujuan || f.alamat_tujuan, f.rt_tujuan, f.rw_tujuan, f.desa_tujuan, f.jumlah_anggota_pindah, t.issueDate],
  },
  'SURAT-PERNIKAHAN': {
    file: 'SURAT KETERANGAN PERNIKAHAN ASAL USUL.doc',
    fields: ['tempat_lahir_calon_suami', 'tanggal_lahir_calon_suami', 'pekerjaan_calon_suami', 'alamat_calon_suami', 'tempat_lahir_calon_istri', 'tanggal_lahir_calon_istri', 'pekerjaan_calon_istri', 'alamat_calon_istri'],
    values: (f, u, n, t) => [f.nama_calon_suami, birth(f, '_calon_suami'), f.pekerjaan_calon_suami, f.nik_calon_suami, ...addressParts(f.alamat_calon_suami || f.alamat_calon_suami_form), f.nama_calon_istri, birth(f, '_calon_istri'), f.pekerjaan_calon_istri, f.nik_calon_istri, ...addressParts(f.alamat_calon_istri), fullDate(f.tanggal_rencana_nikah), t.issueDate],
  },
};

const formFieldDefinitions = {
  tempat_lahir: { label: 'Tempat Lahir Pemohon', type: 'text' },
  tanggal_lahir: { label: 'Tanggal Lahir Pemohon', type: 'date' },
  jenis_kelamin: { label: 'Jenis Kelamin Pemohon', type: 'select', options: ['Laki-laki', 'Perempuan'] },
  agama: { label: 'Agama Pemohon', type: 'select', options: ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'] },
  pekerjaan: { label: 'Pekerjaan Pemohon', type: 'text' },
  status_perkawinan: { label: 'Status Perkawinan', type: 'select', options: ['Belum Kawin', 'Kawin', 'Cerai Hidup', 'Cerai Mati'] },
  no_kk: { label: 'Nomor Kartu Keluarga (KK)', type: 'text', placeholder: '16 digit nomor KK' },
  dusun: { label: 'Dusun', type: 'text' },
  rt: { label: 'RT', type: 'text' },
  rw: { label: 'RW', type: 'text' },
  jenis_nomor: { label: 'Jenis / Nomor Dokumen atau Barang', type: 'text' },
  transportasi: { label: 'Kendaraan / Transportasi', type: 'text' },
  keperluan: { label: 'Keperluan Surat', type: 'textarea' },
  nama_pembanding: { label: 'Nama pada Dokumen Pembanding', type: 'text' },
  nomor_dokumen: { label: 'Nomor Dokumen Pembanding', type: 'text' },
  tempat_lahir_almarhum: { label: 'Tempat Lahir Almarhum/Almarhumah', type: 'text' },
  tanggal_lahir_almarhum: { label: 'Tanggal Lahir Almarhum/Almarhumah', type: 'date' },
  jenis_kelamin_almarhum: { label: 'Jenis Kelamin Almarhum/Almarhumah', type: 'select', options: ['Laki-laki', 'Perempuan'] },
  pekerjaan_almarhum: { label: 'Pekerjaan Almarhum/Almarhumah', type: 'text' },
  dusun_almarhum: { label: 'Dusun Almarhum/Almarhumah', type: 'text' },
  rt_almarhum: { label: 'RT Almarhum/Almarhumah', type: 'text' },
  rw_almarhum: { label: 'RW Almarhum/Almarhumah', type: 'text' },
  nama_kepala_keluarga: { label: 'Nama Kepala Keluarga', type: 'text' },
  dusun_tujuan: { label: 'Dusun Tujuan Pindah', type: 'text' },
  rt_tujuan: { label: 'RT Tujuan Pindah', type: 'text' },
  rw_tujuan: { label: 'RW Tujuan Pindah', type: 'text' },
  desa_tujuan: { label: 'Desa / Kelurahan Tujuan Pindah', type: 'text' },
  tempat_lahir_calon_istri: { label: 'Tempat Lahir Calon Istri', type: 'text' },
  tanggal_lahir_calon_istri: { label: 'Tanggal Lahir Calon Istri', type: 'date' },
  pekerjaan_calon_istri: { label: 'Pekerjaan Calon Istri', type: 'text' },
  alamat_calon_istri: { label: 'Alamat Calon Istri', type: 'textarea' },
};

const extraRequiredFields = {
  'SK-KEMATIAN': ['tempat_lahir_almarhum', 'tanggal_lahir_almarhum', 'jenis_kelamin_almarhum', 'pekerjaan_almarhum', 'dusun_almarhum', 'rt_almarhum', 'rw_almarhum'],
  'SK-PINDAH-KELUAR': ['nama_kepala_keluarga', 'dusun_tujuan', 'rt_tujuan', 'rw_tujuan', 'desa_tujuan'],
  'SURAT-PERNIKAHAN': ['tempat_lahir_calon_istri', 'tanggal_lahir_calon_istri', 'pekerjaan_calon_istri', 'alamat_calon_istri'],
};

function getAdditionalFormFields(serviceCode) {
  const spec = getTemplateSpec(serviceCode);
  if (!spec) return [];
  const names = [...new Set([...(spec.fields || []), ...(extraRequiredFields[serviceCode] || [])])];
  return names.map((name) => ({
    name,
    label: formFieldDefinitions[name]?.label || name.replace(/_/g, ' '),
    type: formFieldDefinitions[name]?.type || 'text',
    options: formFieldDefinitions[name]?.options,
    placeholder: formFieldDefinitions[name]?.placeholder,
    required: true,
  }));
}

function getTemplateSpec(serviceCode) {
  return templateSpecs[serviceCode] || null;
}

function cleanText(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).replace(/[\r\n]+/g, ' ').trim();
  return text || null;
}

function fullDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(`${String(value).slice(0, 10)}T12:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return cleanText(value);
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(date);
}

function shortDate(value) {
  if (!value) return null;
  const formatted = fullDate(value);
  if (!formatted) return null;
  return formatted.replace(/\s+\d{4}$/, '');
}

function weekday(value) {
  if (!value) return null;
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', timeZone: 'Asia/Jakarta' }).format(date);
}

function birth(form, suffix = '') {
  const place = cleanText(form[`tempat_lahir${suffix}`]);
  const date = shortDate(form[`tanggal_lahir${suffix}`]);
  return [place, date].filter(Boolean).join(', ') || null;
}

function addressParts(address = '') {
  const value = String(address || '');
  const rt = value.match(/\bRT\.?\s*0*(\d{1,3})/i)?.[1];
  const rw = value.match(/\bRW\.?\s*0*(\d{1,3})/i)?.[1];
  const dusun = value.match(/(?:Dusun|Dsn\.?)\s+([^,;]+)/i)?.[1]
    ?.replace(/\s+RT\.?\s*\d+[\s\S]*$/i, '')
    ?.trim();
  return [dusun, rt, rw];
}

function addressPart(form, user, part) {
  if (form[part] !== undefined && form[part] !== null && String(form[part]).trim()) return cleanText(form[part]);
  const suffix = part.endsWith('_almarhum') ? '_almarhum' : '';
  if (suffix && form[`alamat${suffix}`]) return addressParts(form[`alamat${suffix}`])[{ dusun: 0, rt: 1, rw: 2 }[part.replace(suffix, '')]];
  const raw = form.alamat_domisili || form.alamat_instansi || user.alamat || '';
  return addressParts(raw)[{ dusun: 0, rt: 1, rw: 2 }[part]] || null;
}

function workPurpose(form) {
  const position = cleanText(form.posisi_pekerjaan);
  const employer = cleanText(form.nama_perusahaan);
  return [position && `Bekerja sebagai ${position}`, employer && `pada ${employer}`].filter(Boolean).join(' ') || null;
}

function partsFromApplication(form, addressField) {
  return addressParts(form[addressField] || '');
}

function serialNumber(nomorPengajuan, id) {
  const match = String(nomorPengajuan || '').match(/-(\d{4})-\d{3}$/);
  return match ? match[1] : String(id || 1).padStart(4, '0');
}

function prepareOfficialLetter({ application, service, user }) {
  const spec = getTemplateSpec(service.kode_layanan);
  if (!spec) return null;
  const form = application.form_data && typeof application.form_data === 'object'
    ? application.form_data
    : {};
  const issueDate = shortDate(new Date());
  const year = String(new Date().getFullYear());
  const person = { ...user, nama: user.nama || application.pemohon_nama, nik: user.nik || application.pemohon_nik };
  const replacements = spec.values(form, person, serialNumber(application.nomor_pengajuan, application.id), { issueDate, year });
  const requiredFields = [...new Set([...(spec.fields || []), ...(extraRequiredFields[service.kode_layanan] || [])])];
  const missing = requiredFields.filter((field) => !form[field] || !String(form[field]).trim());
  return { spec, replacements, missing, year };
}

async function generateOfficialLetterPdf({ application, service, user, outputFilename }) {
  const prepared = prepareOfficialLetter({ application, service, user });
  if (!prepared) return null;
  if (process.platform !== 'win32') {
    throw new Error('Pembuatan PDF dari template Word memerlukan Microsoft Word pada server Windows.');
  }

  const templatePath = path.join(TEMPLATE_ROOT, prepared.spec.file);
  const filename = outputFilename || `draft-${application.id}-${Date.now()}.pdf`;
  const outputPath = path.join(DIRECTORIES.suratHasil, filename);
  const dataPath = path.join(os.tmpdir(), `desadigital-letter-${application.id}-${Date.now()}.json`);
  fs.writeFileSync(dataPath, JSON.stringify({ replacements: prepared.replacements, year: prepared.year }), 'utf8');

  try {
    await execFileAsync('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', GENERATOR_SCRIPT,
      '-TemplatePath', templatePath,
      '-OutputPath', outputPath,
      '-DataPath', dataPath,
    ], { windowsHide: true, timeout: 90000, maxBuffer: 1024 * 1024 });
    if (!fs.existsSync(outputPath)) throw new Error('Microsoft Word tidak menghasilkan PDF template.');
    return {
      path: `surat_hasil/${filename}`,
      fullPath: outputPath,
      originalName: `${service.nama_layanan} - Draft.pdf`,
      missingFields: prepared.missing,
    };
  } catch (error) {
    if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
    const detail = error.stderr || error.message;
    throw new Error(`Gagal membuat PDF template surat: ${String(detail).trim()}`);
  } finally {
    if (fs.existsSync(dataPath)) fs.unlinkSync(dataPath);
  }
}

module.exports = {
  getTemplateSpec,
  getAdditionalFormFields,
  prepareOfficialLetter,
  generateOfficialLetterPdf,
};
