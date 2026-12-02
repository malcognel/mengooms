# Tắt máy chủ AI của MENGOOMS (chỉ tiến trình node đang chạy ai-proxy.mjs).
$found = Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like '*ai-proxy.mjs*' }
if (-not $found) { Write-Host 'Máy chủ AI không chạy.'; return }
$found | ForEach-Object { Stop-Process -Id $_.ProcessId -Force; Write-Host ('Đã tắt tiến trình ' + $_.ProcessId) }
