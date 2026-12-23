Write-Host "1. 停止 Node 进程..."
Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force

Write-Host "2. 清理缓存..."
if (Test-Path ".next") { 
    Write-Host "删除 .next 目录..."
    Remove-Item -Recurse -Force ".next" 
}
if (Test-Path "node_modules/.cache") { 
    Write-Host "删除 node_modules/.cache 目录..."
    Remove-Item -Recurse -Force "node_modules/.cache" 
}

Write-Host "3. 重新构建项目..."
$env:NODE_ENV = "production"
npm run build
if ($LASTEXITCODE -eq 0) {
    Write-Host "构建成功！"
} else {
    Write-Host "构建失败！"
    exit 1
}
