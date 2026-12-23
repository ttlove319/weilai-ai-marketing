#!/bin/bash

# =================================================================
#  FutureAI Portal - One-Click Deployment Script (Fixed & Enhanced)
# =================================================================

# --- Global Configuration ---
set -e  # 关键修复：遇到错误立即退出，防止错误累积
set -o pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Defaults
INSTALL_DIR=$(pwd)
LOG_FILE="${INSTALL_DIR}/install.log"
PM2_APP_NAME="ai-web"
PORT=3000
USE_MIRROR=true

# --- Helper Functions ---
log() {
    echo -e "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >> "$LOG_FILE"
}

info() { log "${BLUE}[INFO] $1${NC}"; }
success() { log "${GREEN}[SUCCESS] $1${NC}"; }
warn() { log "${YELLOW}[WARN] $1${NC}"; }
error() { log "${RED}[ERROR] $1${NC}"; }

check_command() { command -v "$1" &> /dev/null; }

# --- Critical Fixes ---

ensure_swap() {
    info "Checking memory resources..."
    # 获取 Swap 大小 (MB)
    local swap_total=$(free -m | awk '/^Swap:/{print $2}')
    
    # 如果 Swap 小于 2GB，则创建 Swap
    if [ "$swap_total" -lt 2048 ]; then
        warn "Swap space is low ($swap_total MB). Creating 2GB swap file to prevent Build OOM..."
        
        if [ "$EUID" -ne 0 ]; then 
            error "Root privileges required to create swap. Please run as root (sudo)."
            exit 1
        fi
        
        # 创建 Swap 文件
        fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
        chmod 600 /swapfile
        mkswap /swapfile
        swapon /swapfile || true
        
        # 持久化配置
        if ! grep -q "/swapfile" /etc/fstab; then
            echo "/swapfile none swap sw 0 0" >> /etc/fstab
        fi
        
        success "Swap file created and activated."
    else
        success "Swap space is sufficient."
    fi
}

install_node() {
    info "Checking Node.js..."
    if ! check_command node; then
        info "Installing Node.js 20..."
        curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
        apt-get install -y nodejs || yum install -y nodejs
    fi
    node -v
}

setup_project() {
    info "Configuring project..."
    
    # 设置 npm 镜像
    if [[ "$USE_MIRROR" == "true" ]]; then
        npm config set registry https://registry.npmmirror.com
    fi

    # 确保 .env 存在
    if [ ! -f .env ]; then
        if [ -f .env.example ]; then
            cp .env.example .env
            warn "Created .env from example. Please update it with real keys later."
        else
            touch .env
        fi
    fi
}

clean_and_install() {
    info "Cleaning and installing dependencies..."
    
    # 关键修复：清理旧的依赖，防止 module not found 缓存问题
    rm -rf node_modules package-lock.json
    
    # 安装依赖
    npm install
    
    success "Dependencies installed."
}

build_project() {
    info "Building Next.js application..."
    
    # 生成 Prisma Client
    npx prisma generate
    
    # 关键修复：设置内存限制，防止构建进程被杀
    export NODE_OPTIONS="--max-old-space-size=4096"
    
    # 关键修复：如果 .env 没配数据库，给一个假的 URL 防止构建时的静态生成报错
    if ! grep -q "DATABASE_URL" .env; then
        export DATABASE_URL="mysql://root:placeholder@localhost:3306/db"
        warn "Using placeholder DATABASE_URL for build phase."
    fi
    
    npm run build
    success "Build completed."
}

start_service() {
    info "Starting service with PM2..."
    npm install -g pm2
    pm2 delete "$PM2_APP_NAME" 2>/dev/null || true
    pm2 start npm --name "$PM2_APP_NAME" -- start -- -p $PORT
    pm2 save
    success "Service started at http://localhost:$PORT"
}

# --- Main Execution ---

main() {
    echo "Deployment started..." > "$LOG_FILE"
    
    ensure_swap       # 1. 确保内存够用
    install_node      # 2. 检查 Node
    setup_project     # 3. 配置环境
    clean_and_install # 4. 清理并重装依赖 (修复 Module not found)
    build_project     # 5. 构建 (带内存优化)
    start_service     # 6. 启动
    
    echo -e "${GREEN}Deployment Finished! Check install.log for details.${NC}"
}

main "$@"