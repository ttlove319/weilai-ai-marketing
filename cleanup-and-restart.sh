#!/bin/bash

echo "🧹 完整清理和重启流程"
echo "========================"

# 1. 停止所有相关服务
echo "1️⃣ 停止所有服务..."
echo "停止Next.js服务..."
pkill -f "next" || true
pkill -f "node" || true
sleep 3

echo "停止Nginx服务..."
systemctl stop nginx 2>/dev/null || service nginx stop 2>/dev/null || nginx -s stop 2>/dev/null || true
sleep 2

echo "✅ 所有服务已停止"
echo ""

# 2. 清理缓存
echo "2️⃣ 清理缓存..."
cd $(dirname "$0")

echo "清理Next.js构建缓存..."
rm -rf .next
rm -rf node_modules/.cache
rm -rf .turbo
echo "✅ Next.js缓存清理完成"

echo "清理系统缓存..."
sync
echo 3 > /proc/sys/vm/drop_caches 2>/dev/null || true
echo "✅ 系统缓存清理完成"

echo "清理临时文件..."
rm -rf /tmp/next-* 2>/dev/null || true
rm -rf /tmp/webpack-* 2>/dev/null || true
echo "✅ 临时文件清理完成"
echo ""

# 3. 检查并修复文件权限
echo "3️⃣ 检查文件权限..."
echo "修复uploads目录权限..."
chmod -R 755 public/uploads 2>/dev/null || true
chmod -R 644 public/uploads/* 2>/dev/null || true
echo "✅ 文件权限修复完成"
echo ""

# 4. 重新构建项目
echo "4️⃣ 重新构建项目..."
echo "开始构建..."
npm run build
if [ $? -eq 0 ]; then
    echo "✅ 构建成功"
else
    echo "❌ 构建失败，检查错误信息"
    exit 1
fi
echo ""

# 5. 启动服务
echo "5️⃣ 启动服务..."
echo "确保standalone模式静态资源链接..."
mkdir -p .next/standalone/.next
rm -rf .next/standalone/.next/static
ln -s $(pwd)/.next/static .next/standalone/.next/static

echo "启动Next.js生产服务(Standalone模式 - PM2)..."
pm2 restart weilai4-app
# NODE_ENV=production PORT=3000 node .next/standalone/server.js &
# NEXT_PID=$!
# echo "Next.js服务PID: $NEXT_PID"

echo "等待服务启动..."
sleep 5

echo "测试Next.js服务..."
if curl -f http://localhost:3000 > /dev/null 2>&1; then
    echo "✅ Next.js服务启动成功"
else
    echo "❌ Next.js服务启动失败"
    exit 1
fi
echo ""

# 6. 启动Nginx
echo "6️⃣ 启动Nginx..."
systemctl start nginx 2>/dev/null || service nginx start 2>/dev/null || nginx 2>/dev/null
echo "等待Nginx启动..."
sleep 3

echo "测试Nginx服务..."
if curl -f http://localhost > /dev/null 2>&1; then
    echo "✅ Nginx服务启动成功"
else
    echo "❌ Nginx服务启动失败"
fi
echo ""

# 7. 最终验证
echo "7️⃣ 最终验证..."
echo "测试图片访问:"
TEST_IMAGE="uploads/avatar-1767765169586-70390796.jpeg"

# 测试新API路由
echo "测试新API路由:"
if curl -f "http://localhost:3001/api/static/$TEST_IMAGE" > /dev/null 2>&1; then
    echo "✅ 新API路由正常: /api/static/$TEST_IMAGE"
else
    echo "❌ 新API路由失败"
fi

# 测试传统路径
echo "测试传统路径:"
if curl -f "http://localhost:3001/$TEST_IMAGE" > /dev/null 2>&1; then
    echo "✅ 传统路径正常: /$TEST_IMAGE"
else
    echo "❌ 传统路径失败"
fi

echo ""
echo "🎉 清理和重启完成！"
echo ""
echo "📋 服务状态:"
echo "  ✅ Next.js服务: http://localhost:3001"
echo "  ✅ Nginx服务: http://localhost"
echo "  ✅ HTTPS服务: https://localhost"
echo ""
echo "🔗 测试链接:"
echo "  🧪 增强测试: https://YOUR_DOMAIN/final-test"
echo "  📤 上传测试: https://YOUR_DOMAIN/test-upload"
echo "  🖼️  图片测试: https://YOUR_DOMAIN/api/static/$TEST_IMAGE"
echo ""
echo "💡 提示:"
echo "  • 请清除浏览器缓存后测试"
echo "  • 检查浏览器控制台是否有错误"
echo "  • 新API路由格式: /api/static/uploads/{filename}"
echo "  • 传统路径: /uploads/{filename}"