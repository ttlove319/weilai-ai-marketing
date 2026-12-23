# Database Backup Script
# Exports the full MySQL database and pushes to Git

$ErrorActionPreference = "Stop"

# Configuration
$DB_USER = "root"
$DB_PASS = "<DB_PASSWORD>"
$DB_HOST = "localhost"
$DB_NAME = "ai_weilai_wang"
$OUTPUT_FILE = "database/dump.sql"
$README_FILE = "database/README.md"

Write-Host "Starting database backup..."

# Ensure database directory exists
if (!(Test-Path "database")) {
    New-Item -ItemType Directory -Path "database" | Out-Null
}

# Check if mysqldump is available
$MYSQLDUMP_PATH = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe"
if (!(Test-Path $MYSQLDUMP_PATH)) {
    # Fallback to system path if not found at specific location
    if (Get-Command mysqldump -ErrorAction SilentlyContinue) {
        $MYSQLDUMP_PATH = "mysqldump"
    } else {
        Write-Error "mysqldump command not found at '$MYSQLDUMP_PATH' or in PATH."
        exit 1
    }
}

# Export Database
# --routines: Export stored procedures and functions
# --triggers: Export triggers
# --events: Export events
# --hex-blob: Dump binary strings in hex format
# --single-transaction: Consistent snapshot for InnoDB
$dumpCommand = "& `"$MYSQLDUMP_PATH`" -u$DB_USER -p$DB_PASS -h $DB_HOST --routines --triggers --events --hex-blob --single-transaction --databases $DB_NAME --result-file=$OUTPUT_FILE"

# Using Invoke-Expression to handle the command execution properly with arguments
# Note: mysqldump might warn about password on CLI, which is fine for this script context
try {
    Write-Host "Executing: mysqldump..."
    # We use cmd /c to handle redirection properly if needed, but mysqldump has --result-file
    Start-Process -FilePath $MYSQLDUMP_PATH -ArgumentList "-u$DB_USER", "-p$DB_PASS", "-h", "$DB_HOST", "--routines", "--triggers", "--events", "--hex-blob", "--single-transaction", "--databases", "$DB_NAME", "--result-file=$OUTPUT_FILE" -Wait -NoNewWindow
}
catch {
    Write-Error "Failed to execute mysqldump: $_"
    exit 1
}

# Verify file exists and has content
if (!(Test-Path $OUTPUT_FILE) -or (Get-Item $OUTPUT_FILE).Length -eq 0) {
    Write-Error "Backup failed. The SQL file is empty or missing."
    exit 1
}

Write-Host "Database export successful: $OUTPUT_FILE"

# Git Operations
Write-Host "Preparing Git commit..."

# Add files
git add $OUTPUT_FILE
git add $README_FILE

# Check if there are changes to commit
$gitStatus = git status --porcelain
if ($gitStatus) {
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $commitMsg = "chore(db): update database dump $timestamp`n`n- Full schema and data backup`n- Includes stored procedures and triggers`n- Version: $timestamp"
    
    Write-Host "Committing changes..."
    git commit -m $commitMsg
    
    Write-Host "Pushing to remote..."
    git push origin main
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Successfully pushed database backup to remote."
    } else {
        Write-Warning "Git push failed. Please check your remote configuration."
    }
} else {
    Write-Host "No changes detected in database dump. Skipping commit."
}

Write-Host "Done."
