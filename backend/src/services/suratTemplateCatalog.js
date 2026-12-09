const personalFields = {
  birthplace: { name: 'tempat_lahir', label: 'Tempat lahir', type: 'text' },
  birthdate: { name: 'tanggal_lahir', label: 'Tanggal lahir', type: 'date' },
  gender: { name: 'jenis_kelamin', label: 'Jenis kelamin', type: 'select', options: ['Laki-laki', 'Perempuan'] },
  religion: { name: 'agama', label: 'Agama', type: 'select', options: ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'] },
  occupation: { name: 'pekerjaan', label: 'Pekerjaan', type: 'text' },
  marital: { name: 'status_perkawinan', label: 'Status perkawinan', type: 'select', options: ['Belum Kawin', 'Kawin', 'Cerai Hidup', 'Cerai Mati'] },
  dusun: { name: 'dusun', label: 'Dusun', type: 'text' },
  rt: { name: 'rt', label: 'RT', type: 'text' },
  rw: { name: 'rw', label: 'RW', type: 'text' },
};

const field = (name, label, type = 'text', extra = {}) => ({ name, label, type, required: true, ...extra });
const personal = (...keys) => keys.map((key) => ({ ...personalFields[key], required: true }));
const create = (code, name, filename, fields, category = 'Surat Keterangan') => ({
  code: `LOB-${code}`,
  name,
  filename,
  category,
  description: `Surat resmi Desa Lobuk sesuai template ${name}.`,
  requirements: ['Pastikan data yang dimasukkan sesuai dokumen kependudukan dan lampiran pendukung.'],
  fields,
});

const suratTemplateCatalog = [
  create('SKTM', 'Surat Keterangan Tidak Mampu', 'SURAT KET TIDAK MAMPU.doc', [
    ...personal('birthplace', 'birthdate', 'gender', 'marital', 'occupation', 'dusun', 'rt', 'rw'),
  ]),
  create('BELUM-NIKAH', 'Surat Keterangan Belum Menikah', 'SURAT KETERANGAN BELUM NIKAH.doc', [
    ...personal('birthplace', 'birthdate', 'gender', 'occupation', 'dusun', 'rt', 'rw'),
  ]),
  create('DOMISILI', 'Surat Keterangan Domisili', 'SURAT KETERANGAN DOMISILI.doc', [
    ...personal('birthplace', 'birthdate', 'gender', 'occupation', 'marital', 'dusun', 'rt', 'rw'),
  ]),
  create('HILANG', 'Surat Keterangan Hilang', 'SURAT KETERANGAN HILANG.doc', [
    ...personal('birthplace', 'birthdate', 'gender', 'religion', 'occupation', 'marital', 'dusun', 'rt', 'rw'),
    field('barang_hilang', 'Benda atau surat yang hilang'), field('jenis_nomor', 'Jenis atau nomor barang/dokumen'),
  ]),
  create('JALAN', 'Surat Keterangan Jalan / Bepergian / Di Luar Kota', 'SURAT KETERANGAN JALAN BEPERGIAN LUAR KOTA.doc', [
    ...personal('birthplace', 'birthdate', 'occupation', 'dusun', 'rt', 'rw'),
    field('daerah_tujuan', 'Kota atau daerah tujuan'), field('kendaraan', 'Kendaraan yang digunakan'), field('keperluan', 'Keperluan perjalanan', 'textarea'),
  ]),
  create('JANDA-DUDA', 'Surat Keterangan Janda / Duda', 'SURAT KETERANGAN JANDA DUDA.doc', [
    ...personal('birthplace', 'birthdate', 'gender', 'religion', 'occupation', 'marital', 'dusun', 'rt', 'rw'),
  ]),
  create('KELAKUAN-BAIK', 'Surat Keterangan Kelakuan Baik', 'SURAT KETERANGAN KELAKUAN BAIK.doc', [
    ...personal('birthplace', 'birthdate', 'gender', 'religion', 'occupation', 'marital', 'dusun', 'rt', 'rw'),
    field('no_kk', 'Nomor Kartu Keluarga'), field('keperluan', 'Keperluan surat', 'textarea'),
  ]),
  create('KEMATIAN', 'Surat Keterangan Kematian', 'SURAT KETERANGAN KEMATIAN.doc', [
    field('nama_almarhum', 'Nama almarhum/almarhumah'), field('tempat_lahir', 'Tempat lahir'), field('tanggal_lahir', 'Tanggal lahir', 'date'),
    field('jenis_kelamin', 'Jenis kelamin', 'select', { options: ['Laki-laki', 'Perempuan'] }), field('pekerjaan', 'Pekerjaan'),
    field('nik_almarhum', 'NIK almarhum/almarhumah'), ...personal('dusun', 'rt', 'rw'),
    field('hari_meninggal', 'Hari meninggal'), field('tanggal_meninggal', 'Tanggal meninggal', 'date'),
  ]),
  create('KENDARAAN', 'Surat Keterangan Kepemilikan Kendaraan', 'SURAT KETERANGAN KEPEMILIKAN KENDARAAN.doc', [
    ...personal('birthplace', 'birthdate', 'gender', 'dusun', 'rt', 'rw'),
    field('jenis_kendaraan', 'Jenis kendaraan'), field('atas_nama', 'Nama pemilik kendaraan'), field('alamat_kendaraan', 'Alamat pada dokumen kendaraan', 'textarea'),
    field('merk_type', 'Merek/tipe'), field('tahun_pembuatan', 'Tahun pembuatan'), field('warna', 'Warna'), field('no_mesin', 'Nomor mesin'),
    field('no_rangka', 'Nomor rangka'), field('no_polisi', 'Nomor polisi'), field('no_bpkb', 'Nomor BPKB'),
  ]),
  create('KTP-SEMENTARA', 'Surat Keterangan KTP Sementara', 'SURAT KETERANGAN KTP SEMENTARA.doc', [
    ...personal('birthplace', 'birthdate', 'gender', 'religion', 'occupation', 'marital', 'dusun', 'rt', 'rw'),
  ]),
  create('LAHIR', 'Surat Keterangan Lahir', 'SURAT KETERANGAN LAHIR.doc', [
    field('nama_bayi', 'Nama bayi'), field('tempat_lahir', 'Tempat lahir'), field('tanggal_lahir', 'Tanggal lahir', 'date'),
    field('nik_bayi', 'NIK pada surat'),
    field('jenis_kelamin', 'Jenis kelamin', 'select', { options: ['Laki-laki', 'Perempuan'] }), field('agama', 'Agama', 'select', { options: ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'] }),
    field('pekerjaan', 'Pekerjaan'), field('status_perkawinan', 'Status perkawinan', 'select', { options: ['Belum Kawin', 'Kawin', 'Cerai Hidup', 'Cerai Mati'] }),
    ...personal('dusun', 'rt', 'rw'), field('nama_ayah', 'Nama ayah'), field('nama_ibu', 'Nama ibu'),
  ]),
  create('PENGHASILAN', 'Surat Keterangan Penghasilan', 'SURAT KETERANGAN PENGHASILAN.doc', [
    ...personal('birthplace', 'birthdate', 'gender', 'religion', 'occupation', 'marital', 'dusun', 'rt', 'rw'),
    field('penghasilan_per_bulan', 'Penghasilan per bulan'), field('penghasilan_terbilang', 'Penghasilan terbilang'),
  ]),
  create('PERNIKAHAN-ASAL-USUL', 'Surat Keterangan Pernikahan / Asal-Usul', 'SURAT KETERANGAN PERNIKAHAN ASAL USUL.doc', [
    field('nama_suami', 'Nama suami'), field('tempat_lahir_suami', 'Tempat lahir suami'), field('tanggal_lahir_suami', 'Tanggal lahir suami', 'date'),
    field('pekerjaan_suami', 'Pekerjaan suami'), field('nik_suami', 'NIK suami'),
    field('dusun_suami', 'Dusun suami'), field('rt_suami', 'RT suami'), field('rw_suami', 'RW suami'),
    field('nama_istri', 'Nama istri'), field('tempat_lahir_istri', 'Tempat lahir istri'), field('tanggal_lahir_istri', 'Tanggal lahir istri', 'date'),
    field('pekerjaan_istri', 'Pekerjaan istri'), field('nik_istri', 'NIK istri'),
    field('dusun_istri', 'Dusun istri'), field('rt_istri', 'RT istri'), field('rw_istri', 'RW istri'),
    field('tanggal_menikah', 'Tanggal menikah', 'date'),
  ], 'Surat Pernikahan'),
  create('SATU-NAMA', 'Surat Keterangan Satu Nama', 'SURAT KETERANGAN SATU NAMA.doc', [
    ...personal('birthplace', 'birthdate', 'gender', 'religion', 'occupation', 'marital', 'dusun', 'rt', 'rw'),
    field('nama_pada_dokumen', 'Nama yang tercantum pada dokumen'), field('jenis_dokumen', 'Jenis dokumen'), field('nomor_dokumen', 'Nomor dokumen'),
  ]),
  create('TAKSIRAN-TANAH', 'Surat Keterangan Taksiran Harga Tanah', 'SURAT KETERANGAN TAKSIRAN HARGA TANAH.doc', [
    field('hari', 'Hari'), field('tanggal_penilaian', 'Tanggal penilaian', 'date'), field('bulan_penilaian', 'Bulan penilaian'), field('tahun_penilaian', 'Tahun penilaian'),
    field('luas_tanah', 'Luas tanah (m²)'), field('dusun_tanah', 'Dusun lokasi tanah'), field('nomor_shm', 'Nomor SHM'), field('nama_shm', 'Nama pemilik SHM'),
    field('harga_per_meter', 'Harga per meter persegi'), field('harga_terbilang', 'Harga terbilang'),
    field('batas_utara', 'Batas utara'), field('batas_selatan', 'Batas selatan'), field('batas_timur', 'Batas timur'), field('batas_barat', 'Batas barat'), field('penggunaan_tanah', 'Penggunaan tanah'),
  ]),
  create('STATUS-TANAH', 'Surat Keterangan Status Tanah', 'SURAT KETERANGAN TANAH TIDAK BERMASALAH.doc', [
    field('nama_pemohon', 'Nama pemohon'), field('nik_pemohon', 'NIK pemohon'), field('nama_shm', 'Nama pada SHM'), field('nomor_shm', 'Nomor SHM'),
    field('luas_tanah', 'Luas tanah (m²)'), field('penggunaan_tanah', 'Penggunaan tanah'), ...personal('dusun', 'rt', 'rw'),
  ]),
  create('USAHA', 'Surat Keterangan Usaha', 'SURAT KETERANGAN USAHA.docx', [
    ...personal('birthplace', 'birthdate', 'gender', 'religion', 'occupation', 'marital', 'dusun', 'rt', 'rw'),
    field('jenis_usaha', 'Jenis usaha'),
  ]),
  create('PINDAH', 'Surat Pengantar Pindah', 'SURAT PENGANTAR PINDAH.doc', [
    field('no_kk', 'Nomor Kartu Keluarga'), field('nama_kepala_keluarga', 'Nama kepala keluarga'), ...personal('dusun', 'rt', 'rw'),
    field('dusun_tujuan', 'Dusun tujuan'), field('rt_tujuan', 'RT tujuan'), field('rw_tujuan', 'RW tujuan'), field('desa_tujuan', 'Desa/kelurahan tujuan'),
    field('kecamatan_tujuan', 'Kecamatan tujuan'), field('kabupaten_tujuan', 'Kabupaten tujuan'), field('provinsi_tujuan', 'Provinsi tujuan'), field('jumlah_pindah', 'Jumlah anggota yang pindah', 'number'),
  ], 'Surat Permohonan'),
];

module.exports = { suratTemplateCatalog };
