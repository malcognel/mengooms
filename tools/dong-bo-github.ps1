# Đồng bộ clone\ trên Drive lên GitHub (malcognel/mengooms, nhánh main).
# Dùng: powershell -File dong-bo-github.ps1 -Message "mô tả thay đổi"
# Thêm -DryRun để chỉ xem file nào thay đổi, không commit, không push.
# Chỉ thêm và sửa file. Không xóa file nào trên GitHub (scrape/ và mobile ui/ chỉ có ở repo).
param(
  [string]$Message = "Cập nhật MENGOOMS từ Drive",
  [switch]$DryRun
)
$ErrorActionPreference = 'Stop'
$src  = Split-Path -Parent $PSScriptRoot            # thư mục clone\
$repo = 'https://github.com/malcognel/mengooms'
$tmp  = Join-Path ([IO.Path]::GetTempPath()) ("mengooms-sync-" + [guid]::NewGuid().ToString('N').Substring(0,8))
$skipDirs = @('.claude', 'docs\archive', '.git', 'server\.wrangler', 'server\node_modules')     # không đẩy lên GitHub
$textExt  = '.js','.css','.html','.md','.json','.txt','.ps1','.svg'

git clone --quiet $repo $tmp
if ($LASTEXITCODE -ne 0) { throw "Không clone được $repo" }

$utf8 = New-Object Text.UTF8Encoding($false)
Get-ChildItem $src -Recurse -File | ForEach-Object {
  $rel = $_.FullName.Substring($src.Length).TrimStart('\')
  foreach ($d in $skipDirs) { if ($rel -like "$d\*" -or $rel -eq $d) { return } }
  $dst = Join-Path $tmp $rel
  New-Item -ItemType Directory -Force (Split-Path $dst) | Out-Null
  if ($textExt -contains $_.Extension.ToLower()) {
    $t = [IO.File]::ReadAllText($_.FullName).Replace("`r`n", "`n")
    [IO.File]::WriteAllText($dst, $t, $utf8)
  } else {
    Copy-Item $_.FullName $dst -Force
  }
}

Push-Location $tmp
try {
  git -c core.safecrlf=false add -A
  $changes = git status --short
  if (-not $changes) { Write-Output 'Không có thay đổi: GitHub đã khớp Drive.'; return }
  Write-Output "File thay đổi:"; $changes
  if ($DryRun) { Write-Output '(DryRun: chưa commit, chưa push)'; return }
  git -c user.name='MENGOOMS' -c user.email='noreply@users.noreply.github.com' commit -q -m $Message
  git push --quiet origin main 2>&1 | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Push thất bại' }
  Write-Output ("Đã push: " + (git rev-parse --short HEAD))
} finally {
  Pop-Location
  Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
