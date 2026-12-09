param(
  [Parameter(Mandatory=$true)][string]$TemplatePath,
  [Parameter(Mandatory=$true)][string]$OutputPath,
  [Parameter(Mandatory=$true)][string]$PayloadPath
)

$ErrorActionPreference = 'Stop'
$script:blankPattern = '[.\u2026]{3,}'

function Set-BlankValues($range, [string[]]$items) {
  $document = $range.Document
  $start = $range.Start
  $end = $range.End
  foreach ($item in $items) {
    $search = $document.Range($start, $end)
    $find = $search.Find
    $find.ClearFormatting()
    $find.Text = '...'
    $find.Forward = $true
    $find.Wrap = 0
    $find.MatchWildcards = $false
    $found = $find.Execute()
    if (-not $found) {
      $search = $document.Range($start, $end)
      $find = $search.Find
      $find.ClearFormatting()
      $find.Text = [string][char]0x2026
      $find.Forward = $true
      $find.Wrap = 0
      $find.MatchWildcards = $false
      $found = $find.Execute()
    }
    if ($found) {
      $blankStart = $search.Start
      $blankEnd = $search.End
      while ($blankEnd -lt $end) {
        $nextChar = [string]$document.Range($blankEnd, $blankEnd + 1).Text
        if ($nextChar -eq '.' -or $nextChar -eq [string][char]0x2026) { $blankEnd++ } else { break }
      }
      $document.Range($blankStart, $blankEnd).Text = [string]$item
    }
  }
}

$payload = [IO.File]::ReadAllText($PayloadPath, [Text.Encoding]::UTF8) | ConvertFrom-Json
$word = $null
$doc = $null
try {
  $word = New-Object -ComObject Word.Application
  $word.Visible = $false
  $word.DisplayAlerts = 0
  $doc = $word.Documents.Open($TemplatePath, $false, $true)
  $data = @{}
  foreach ($property in $payload.form_data.PSObject.Properties) {
    $value = [string]$property.Value
    if ($value -match '^\d{4}-\d{2}-\d{2}$') {
      try { $value = [datetime]::ParseExact($value, 'yyyy-MM-dd', [Globalization.CultureInfo]::InvariantCulture).ToString('dd MMMM yyyy', [Globalization.CultureInfo]::GetCultureInfo('id-ID')) } catch {}
    }
    $data[[string]$property.Name] = $value
  }

  $data['nama'] = [string]$payload.nama
  $data['nik'] = [string]$payload.nik
  if ([string]$payload.alamat -match '(?i)Dusun\s+(.+?)\s+RT\.?\s*(\d+)\s*/?\s*RW\.?\s*(\d+)') {
    if (-not $data['dusun']) { $data['dusun'] = $matches[1].Trim() }
    if (-not $data['rt']) { $data['rt'] = $matches[2] }
    if (-not $data['rw']) { $data['rw'] = $matches[3] }
  }
  foreach ($field in $payload.form_schema) {
    if ($data.ContainsKey([string]$field.name) -and $data[[string]$field.name]) {
      $data[[string]$field.label] = $data[[string]$field.name]
    }
  }
  if ($data['tempat_lahir'] -and $data['tanggal_lahir']) { $data['tempat_tanggal_lahir'] = "$($data['tempat_lahir']), $($data['tanggal_lahir'])" }
  if ($data['dusun'] -and $data['rt'] -and $data['rw']) { $data['alamat_dusun'] = "$($data['dusun'])"; $data['alamat_rt'] = "$($data['rt'])"; $data['alamat_rw'] = "$($data['rw'])" }

  $nameByCode = @{
    'LOB-KEMATIAN'='nama_almarhum'; 'LOB-LAHIR'='nama_bayi'; 'LOB-STATUS-TANAH'='nama_pemohon';
  }
  if ($nameByCode.ContainsKey([string]$payload.template_code)) { $data['nama'] = $data[$nameByCode[[string]$payload.template_code]] }
  if ($payload.template_code -eq 'LOB-KEMATIAN') { $data['nik'] = $data['nik_almarhum'] }
  if ($payload.template_code -eq 'LOB-LAHIR') { $data['nik'] = $data['nik_bayi'] }

  $aliases = @{
    'nama'='nama'; 'nama lengkap'='nama'; 'nama pemohon'='nama'; 'nik'='nik'; 'nik pemohon'='nik';
    'tempat tanggal lahir'='tempat_tanggal_lahir'; 'tempat tgl lahir'='tempat_tanggal_lahir';
    'jenis kelamin'='jenis_kelamin'; 'agama'='agama';
    'status'='status_perkawinan'; 'status perkawinan'='status_perkawinan'; 'pekerjaan'='pekerjaan';
    'no kk'='no_kk'; 'no kartu keluarga'='no_kk'; 'keperluan'='keperluan';
    'dusun'='dusun'; 'rt'='rt'; 'rw'='rw'; 'nama shm'='nama_shm'; 'no shm'='nomor_shm';
    'luas tanah'='luas_tanah'; 'penggunaan'='penggunaan_tanah'; 'penggunaan saat ini'='penggunaan_tanah';
    'jenis kendaraan'='jenis_kendaraan'; 'atas nama'='atas_nama'; 'alamat'='alamat_kendaraan';
    'merk type'='merk_type'; 'tahun pembuatan'='tahun_pembuatan'; 'warna'='warna'; 'no mesin'='no_mesin';
    'no rangka'='no_rangka'; 'no polisi'='no_polisi'; 'no bpkb'='no_bpkb';
    'nama kepala keluarga'='nama_kepala_keluarga'; 'nomor kartu keluarga'='no_kk';
    'desa kel'='desa_tujuan'; 'kecamatan'='kecamatan_tujuan'; 'kabupaten'='kabupaten_tujuan'; 'provinsi'='provinsi_tujuan';
    'jumlah yang pindah'='jumlah_pindah'; 'nama bayi'='nama_bayi'; 'nama ayah'='nama_ayah'; 'nama ibu'='nama_ibu';
  }

  $maritalRole = 'suami'
  for ($i = 1; $i -le $doc.Paragraphs.Count; $i++) {
    $range = $doc.Paragraphs.Item($i).Range
    $text = ([string]$range.Text -replace '[\r\a]+','').Trim()
    if ($text -match 'Status\s*:\s*Suami') { $maritalRole = 'suami' }
    if ($text -match 'Status\s*:\s*Isteri|Status\s*:\s*Istri') { $maritalRole = 'istri' }
    if ($text -match '^Nomor\s*:' -and $text -match $script:blankPattern) {
      Set-BlankValues $range @([string]$payload.nomor_surat)
      continue
    }
    if ($text -match '^Sumenep,') {
      $today = [datetime]::Now.ToString('dd MMMM', [Globalization.CultureInfo]::GetCultureInfo('id-ID'))
      Set-BlankValues $range @($today)
      continue
    }

    $label = ''
    if ($text.Contains(':')) { $label = (($text -split ':',2)[0] -replace '[^\p{L}\p{N}]',' ' -replace '\s+',' ').Trim().ToLowerInvariant() }
    if (-not $label -and $text -match $script:blankPattern) {
      for ($back = 1; $back -le 3 -and $i - $back -ge 1; $back++) {
        $prior = ([string]$doc.Paragraphs.Item($i-$back).Range.Text -replace '[\r\a]+','').Trim()
        if ($prior -match '^\s*:\s*$' -and $i-$back-1 -ge 1) { $prior = ([string]$doc.Paragraphs.Item($i-$back-1).Range.Text -replace '[\r\a]+','').Trim() }
        if ($prior -match '^([^:]+):\s*$') { $prior = $matches[1] }
        $priorLabel = ($prior -replace '[^\p{L}\p{N}]',' ' -replace '\s+',' ').Trim().ToLowerInvariant()
        if ($aliases.ContainsKey($priorLabel)) { $label = $priorLabel; break }
      }
    }

    if ($text -match 'kehilangan benda') { Set-BlankValues $range @($data['barang_hilang'], $data['jenis_nomor']); continue }
    if ($text -match 'melakukan perjalanan Ke') { Set-BlankValues $range @($data['daerah_tujuan'], $data['kendaraan'], $data['keperluan']); continue }
    if ($text -match 'meninggal dunia pada hari') { Set-BlankValues $range @($data['hari_meninggal'], $data['tanggal_meninggal']); continue }
    if ($text -match 'yang lahir pada Tanggal') { Set-BlankValues $range @($data['tanggal_lahir'], $data['nama_ayah'], $data['nama_ibu']); continue }
    if ($text -match 'memiliki / berpenghasilan Rp\.') { Set-BlankValues $range @($data['penghasilan_per_bulan'], $data['penghasilan_terbilang']); continue }
    if ($text -match 'dinyatakan sama dengan nama') { Set-BlankValues $range @($data['nama_pada_dokumen'], $data['jenis_dokumen'], $data['nomor_dokumen']); continue }
    if ($text -match 'menikah pada tanggal') { Set-BlankValues $range @($data['tanggal_menikah']); continue }
    if ($text -match 'memiliki usaha') { Set-BlankValues $range @($data['jenis_usaha']); continue }
    if ($text -match 'dibuat untuk keperluan') { Set-BlankValues $range @($data['keperluan']); continue }
    if ($text -match 'Tanah seluas') { Set-BlankValues $range @($data['luas_tanah'], $data['dusun_tanah'], $data['nomor_shm'], $data['nama_shm']); continue }
    if ($text -match 'Tercatat atas nama') { Set-BlankValues $range @($data['nama_shm']); continue }
    if ($text -match 'per meter perseginya') { Set-BlankValues $range @($data['harga_per_meter'], $data['harga_terbilang']); continue }
    if ($text -match 'hari ini') { Set-BlankValues $range @($data['hari'], $data['tanggal_penilaian'], $data['bulan_penilaian'], $data['tahun_penilaian']); continue }

    if ($text -match 'Sebelah Utara') { Set-BlankValues $range @($data['batas_utara']); continue }
    if ($text -match 'Sebelah Selatan') { Set-BlankValues $range @($data['batas_selatan']); continue }
    if ($text -match 'Sebelah Timur') { Set-BlankValues $range @($data['batas_timur']); continue }
    if ($text -match 'Sebelah Barat') { Set-BlankValues $range @($data['batas_barat']); continue }

    if ($text -match 'Dusun' -and $text -match $script:blankPattern -and $text -match 'RT\.') {
      if ($payload.template_code -eq 'LOB-PINDAH' -and $text -match 'Alamat Tujuan') { Set-BlankValues $range @($data['dusun_tujuan'], $data['rt_tujuan'], $data['rw_tujuan']); continue }
      if ($payload.template_code -eq 'LOB-PERNIKAHAN-ASAL-USUL') { $suffix = $maritalRole } else { $suffix = '' }
      $dusun = if ($suffix) { $data["dusun_$suffix"] } else { $data['dusun'] }
      $rt = if ($suffix) { $data["rt_$suffix"] } else { $data['rt'] }
      $rw = if ($suffix) { $data["rw_$suffix"] } else { $data['rw'] }
      Set-BlankValues $range @($dusun, $rt, $rw)
      continue
    }
    if ($payload.template_code -eq 'LOB-PERNIKAHAN-ASAL-USUL' -and $label -match '^(nama|tempat tanggal lahir|pekerjaan|nik)$') {
      $key = switch ($label) { 'nama' { "nama_$maritalRole" } 'tempat tanggal lahir' { "tempat_tanggal_lahir_$maritalRole" } 'pekerjaan' { "pekerjaan_$maritalRole" } 'nik' { "nik_$maritalRole" } }
      if ($label -eq 'tempat tanggal lahir') {
        $data[$key] = "$($data["tempat_lahir_$maritalRole"]), $($data["tanggal_lahir_$maritalRole"])"
      }
      Set-BlankValues $range @($data[$key])
      continue
    }
    if ($data.ContainsKey($label) -and $data[$label]) {
      $key = $label
      Set-BlankValues $range @($data[$key])
      continue
    }
    if ($aliases.ContainsKey($label)) {
      $key = $aliases[$label]
      if ($data.ContainsKey($key) -and $data[$key]) { Set-BlankValues $range @($data[$key]) }
      continue
    }
  }

  $doc.ExportAsFixedFormat($OutputPath, 17)
} finally {
  if ($doc) { $doc.Close(0) }
  if ($word) { $word.Quit() }
  if (Test-Path -LiteralPath $PayloadPath) { Remove-Item -LiteralPath $PayloadPath -Force }
}
