
Write-Host "1. Stopping Node processes..."
Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force

Write-Host "2. Cleaning cache for PC App..."
if (Test-Path "d:\wwwroot\weilai2\.next") { 
    Remove-Item -Recurse -Force "d:\wwwroot\weilai2\.next" 
    Write-Host "Deleted .next"
}
if (Test-Path "d:\wwwroot\weilai2\node_modules\.cache") { 
    Remove-Item -Recurse -Force "d:\wwwroot\weilai2\node_modules\.cache" 
    Write-Host "Deleted node_modules/.cache"
}

Write-Host "3. Cleaning cache for Mobile Client..."
if (Test-Path "d:\wwwroot\weilai2\mobile-client\node_modules\.vite") { 
    Remove-Item -Recurse -Force "d:\wwwroot\weilai2\mobile-client\node_modules\.vite" 
    Write-Host "Deleted mobile-client/.vite"
}

Write-Host "Cleanup finished."
