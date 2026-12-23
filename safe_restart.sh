#!/bin/bash

# 定义日志颜色
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}🛡️ 安全清理和重启流程 (防掉线版)${NC}"
echo "=================================="

# 检查 PM2 是否安装
if ! command -v pm2 &> /dev/null; then
    echo -e "${RED}❌ PM2 未安装，请先安装 PM2${NC}"
    exit 1
fi

# 1. 优雅停止服务 (使用 PM2)
echo -e "${YELLOW}1️⃣ 停止应用服务...${NC}"
echo "停止 Next.js 服务 (PM2)..."
pm2 stop weilai4-app || echo "PM2 服务可能未启动，继续..."

# ⚠️ 关键修改：移除 pkill -f "node" 和 pkill -f "next"，防止误杀 SSH/IDE 进程导致掉线
# 只依赖 PM2 来管理应用进程

# 2. 清理缓存
echo -e "${YELLOW}2️⃣ 清理缓存...${NC}"
cd $(dirname "$0")

echo "清理 Next.js 构建缓存..."
rm -rf .next
rm -rf node_modules/.cache
rm -rf .turbo
echo -e "${GREEN}✅ Next.js 缓存清理完成${NC}"

echo "清理系统缓存 (释放内存)..."
sync
echo 3 > /proc/sys/vm/drop_caches 2>/dev/null || true
echo -e "${GREEN}✅ 系统缓存清理完成${NC}"

echo "清理临时文件..."
rm -rf /tmp/next-* 2>/dev/null || true
rm -rf /tmp/webpack-* 2>/dev/null || true
echo -e "${GREEN}✅ 临时文件清理完成${NC}"

# 3. 检查并修复文件权限
echo -e "${YELLOW}3️⃣ 检查文件权限...${NC}"
echo "修复uploads目录权限..."
chmod -R 755 public/uploads 2>/dev/null || true
chmod -R 644 public/uploads/* 2>/dev/null || true
echo -e "${GREEN}✅ 文件权限修复完成${NC}"

# 4. 重新构建项目
echo -e "${YELLOW}4️⃣ 重新构建项目...${NC}"
echo "开始构建..."
# 增加内存限制防止 OOM 导致连接断开
export NODE_OPTIONS="--max-old-space-size=4096" 
npm run build
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ 构建成功${NC}"
else
    echo -e "${RED}❌ 构建失败，终止重启流程，以保留旧服务（如果还在运行）或避免错误启动${NC}"
    exit 1
fi
echo ""

# 5. 准备启动文件 (Standalone 模式支持)
echo -e "${YELLOW}5️⃣ 准备启动文件...${NC}"
mkdir -p .next/standalone/.next
rm -rf .next/standalone/.next/static
ln -s $(pwd)/.next/static .next/standalone/.next/static
echo -e "${GREEN}✅ 静态资源链接已创建${NC}"

# 6. 重启应用
echo -e "${YELLOW}6️⃣ 重启应用服务...${NC}"
pm2 restart weilai4-app || pm2 start npm --name "weilai4-app" -- start -- -p 3001
echo -e "${GREEN}✅ 应用服务已重启${NC}"

echo "等待服务启动..."
sleep 5

echo "测试 Next.js 服务..."
# 检查端口 3001 (根据 pm2 describe 结果)
if curl -f http://localhost:3001 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Next.js 服务启动成功 (Port 3001)${NC}"
else
    echo -e "${RED}⚠️ Next.js 服务响应异常，尝试检查端口 3000...${NC}"
    if curl -f http://localhost:3000 > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Next.js 服务启动成功 (Port 3000)${NC}"
    else
        echo -e "${RED}❌ Next.js 服务启动失败，请检查 PM2 日志${NC}"
        # 不退出，尝试继续检查 Nginx
    fi
fi
echo ""

# 7. Nginx 操作 (更安全的方式)
echo -e "${YELLOW}7️⃣ 检查并重载 Nginx...${NC}"
# 先测试配置
if nginx -t; then
    echo "✅ Nginx 配置检查通过，正在重载..."
    # 使用 reload 而不是 restart，避免连接瞬间中断
    systemctl reload nginx 2>/dev/null || service nginx reload 2>/dev/null || nginx -s reload 2>/dev/null
    echo -e "${GREEN}✅ Nginx 已重载${NC}"
else
    echo -e "${RED}❌ Nginx 配置检查失败！不执行重启，请检查配置。${NC}"
fi

echo ""
echo -e "${GREEN}🎉 安全重启完成！${NC}"
echo ""
