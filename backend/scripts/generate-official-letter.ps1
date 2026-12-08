param(
  [Parameter(Mandatory = $true)][string]$TemplatePath,
  [Parameter(Mandatory = $true)][string]$OutputPath,
  [Parameter(Mandatory = $true)][string]$DataPath
)

$ErrorActionPreference = 'Stop'
$word = $null
$document = $null

try {
  $payload = Get-Content -LiteralPath $DataPath -Raw | ConvertFrom-Json
  if (-not (Test-Path -LiteralPath $TemplatePath -PathType Leaf)) {
    throw "Template surat tidak ditemukan: $TemplatePath"
  }

  $outputDirectory = Split-Path -Parent $OutputPath
  New-Item -ItemType Directory -Force -Path $outputDirectory | Out-Null

  $word = New-Object -ComObject Word.Application
  $word.Visible = $false
  $word.DisplayAlerts = 0
  $document = $word.Documents.Open($TemplatePath, $false, $true)

  $contentText = $document.Content.Text
  $placeholders = [regex]::Matches($contentText, '[\.\u2026]{3,}')
  $values = @($payload.replacements)
  if ($placeholders.Count -ne $values.Count) {
    throw "Jumlah placeholder template tidak cocok (ditemukan $($placeholders.Count), nilai diterima $($values.Count))."
  }

  # Find each placeholder in order. Word character offsets can differ from the
  # text string when floating logo shapes are anchored in the document body.
  $cursor = $document.Content.Start
  for ($index = 0; $index -lt $placeholders.Count; $index++) {
    $value = $values[$index]
    $match = $placeholders[$index]
    $range = $document.Range($cursor, $document.Content.End)
    $findPlaceholder = $range.Find
    $findPlaceholder.ClearFormatting()
    $findPlaceholder.Text = $match.Value
    $findPlaceholder.Forward = $true
    $findPlaceholder.Wrap = 0
    $findPlaceholder.Format = $false
    $findPlaceholder.MatchCase = $false
    $findPlaceholder.MatchWholeWord = $false
    $findPlaceholder.MatchWildcards = $false
    if (-not $findPlaceholder.Execute()) {
      throw "Placeholder $index tidak ditemukan dalam urutan template resmi."
    }
    if ($null -ne $value -and -not [string]::IsNullOrWhiteSpace([string]$value)) {
      $replacement = ([string]$value) -replace '[\r\n]+', ' '
      $range.Text = $replacement
    }
    $cursor = $range.End
  }

  # The official templates use a fixed year in their printed date lines.
  $year = [string]$payload.year
  if ($year) {
    $find = $document.Content.Find
    $find.ClearFormatting()
    $find.Replacement.ClearFormatting()
    $find.Text = '2026'
    $find.Replacement.Text = $year
    $find.Forward = $true
    $find.Wrap = 1
    $find.Format = $false
    $find.MatchCase = $false
    $find.MatchWholeWord = $false
    $find.MatchWildcards = $false
    $find.Execute('2026', $false, $false, $false, $false, $false, $true, 1, $false, $year, 2) | Out-Null
  }

  $document.ExportAsFixedFormat($OutputPath, 17)
  if (-not (Test-Path -LiteralPath $OutputPath -PathType Leaf)) {
    throw 'Word tidak menghasilkan berkas PDF.'
  }
}
finally {
  if ($document) { $document.Close(0) | Out-Null }
  if ($word) { $word.Quit() | Out-Null }
  if ($document) { [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($document) }
  if ($word) { [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) }
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
}
