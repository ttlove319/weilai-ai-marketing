# Production Backup Script
# Requirements:
# 1. MySQL consistent backup (mysqldump with FLUSH TABLES WITH READ LOCK -> --lock-all-tables)
# 2. Code full backup (excluding logs, .git, temp)
# 3. Naming conventions and compression

param (
    [string]$BackupRoot = "$PSScriptRoot\..\backups"
)

$ErrorActionPreference = "Stop"

# --- Configuration ---
$ProjectRoot = Resolve-Path "$PSScriptRoot\.."
$EnvFile = "$ProjectRoot\.env"
$MysqlDumpPath = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe"

# Check if mysqldump exists
if (-not (Test-Path $MysqlDumpPath)) {
    Write-Error "mysqldump.exe not found at $MysqlDumpPath. Please update the script with the correct path."
    exit 1
}

# Load .env variables
if (Test-Path $EnvFile) {
    Get-Content $EnvFile | ForEach-Object {
        if ($_ -match '^\s*([^#=]+)\s*=\s*(.*)$') {
            $key = $matches[1]
            $val = $matches[2].Trim('"').Trim("'")
            [Environment]::SetEnvironmentVariable($key, $val, "Process")
        }
    }
}

$DbUrl = $env:DATABASE_URL
if (-not $DbUrl) {
    Write-Error "DATABASE_URL not found in .env"
    exit 1
}

# Parse Database URL (mysql://user:pass@host:port/dbname)
if ($DbUrl -match 'mysql://([^:]+):([^@]+)@([^:]+):(\d+)/(.+)') {
    $DbUser = $matches[1]
    $DbPass = $matches[2]
    $DbHost = $matches[3]
    $DbPort = $matches[4]
    $DbName = $matches[5]
} else {
    Write-Error "Could not parse DATABASE_URL format. Expected: mysql://user:pass@host:port/dbname"
    exit 1
}

# Timestamp for naming
$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"

# Create Backup Directories
$DbBackupDir = "$BackupRoot\db"
$CodeBackupDir = "$BackupRoot\code"
New-Item -ItemType Directory -Force -Path $DbBackupDir | Out-Null
New-Item -ItemType Directory -Force -Path $CodeBackupDir | Out-Null

# --- Task 1: MySQL Backup ---
$SqlFile = "$DbBackupDir\${DbName}_${Timestamp}.sql"
$GzFile = "$SqlFile.gz"

Write-Host "[$([DateTime]::Now)] Starting MySQL Backup..."
Write-Host "Target: $DbName on $DbHost"

# Construct arguments
# --lock-all-tables corresponds to FLUSH TABLES WITH READ LOCK for the duration of the dump
# --quick enforces row-by-row retrieval
# --events --routines --triggers ensures full schema backup
$DumpArgs = @(
    "--user=$DbUser",
    "--password=$DbPass",
    "--host=$DbHost",
    "--port=$DbPort",
    "--lock-all-tables",
    "--quick",
    "--events",
    "--routines",
    "--triggers",
    "--result-file=$SqlFile",
    "$DbName"
)

try {
    & $MysqlDumpPath $DumpArgs
    if ($LASTEXITCODE -ne 0) { throw "mysqldump exited with code $LASTEXITCODE" }
    
    Write-Host "Dump created. Compressing to .gz..."
    
    # Compress using .NET GZipStream
    $InStream = [System.IO.File]::OpenRead($SqlFile)
    $OutStream = [System.IO.File]::Create($GzFile)
    $GzipStream = New-Object System.IO.Compression.GZipStream($OutStream, [System.IO.Compression.CompressionMode]::Compress)
    $InStream.CopyTo($GzipStream)
    $GzipStream.Close()
    $OutStream.Close()
    $InStream.Close()
    
    # Remove original SQL file
    Remove-Item $SqlFile
    
    Write-Host "MySQL Backup Completed: $GzFile"
} catch {
    Write-Error "MySQL Backup Failed: $_"
    # Cleanup partial files
    if (Test-Path $SqlFile) { Remove-Item $SqlFile }
    exit 1
}

# --- Task 2: Code Backup ---
$ProjectName = "project" # As per requirements
$TarFile = "$CodeBackupDir\${ProjectName}_${Timestamp}.tar.gz"

Write-Host "[$([DateTime]::Now)] Starting Code Backup..."
Write-Host "Source: $ProjectRoot"

# Define exclusions
# Note: tar exclusions are pattern based.
# We exclude logs, temporary files, .git, and the backup directory itself to prevent infinite recursion
$Exclusions = @(
    "--exclude", "logs",
    "--exclude", ".git",
    "--exclude", ".vscode",
    "--exclude", ".trae",
    "--exclude", ".next",
    "--exclude", "dist",
    "--exclude", "node_modules",
    "--exclude", "tmp",
    "--exclude", "temp",
    "--exclude", "backups",
    "--exclude", "*.log",
    "--exclude", "*.wav",
    "--exclude", "*.pcm",
    "--exclude", "*.map",
    "--exclude", "*.zip",
    "--exclude", "*.tar.gz",
    "--exclude", "*.rar"
)

try {
    # Change to project root to keep paths relative in the archive
    Push-Location $ProjectRoot
    
    # Run tar
    # -c: create
    # -z: gzip
    # -f: file
    # .: current directory
    # Note: Using cmd /c to ensure argument parsing works correctly if powershell has issues with tar flags, 
    # but direct call usually works.
    
    # Using 'tar' directly.
    tar $Exclusions -czf "$TarFile" .
    
    if ($LASTEXITCODE -ne 0) { throw "tar exited with code $LASTEXITCODE" }
    
    Pop-Location
    Write-Host "Code Backup Completed: $TarFile"
} catch {
    Write-Error "Code Backup Failed: $_"
    exit 1
}

Write-Host "[$([DateTime]::Now)] All backups finished successfully."
