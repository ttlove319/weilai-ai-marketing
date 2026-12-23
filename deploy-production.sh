#!/bin/bash

# 生产环境部署脚本
# 用于解决外网图片上传显示问题

echo "🚀 开始生产环境部署优化..."

# 1. 停止当前服务
echo "📤 停止当前服务..."
pkill -f "next start" || true
sleep 2

# 2. 清理缓存
echo "🧹 清理缓存..."
rm -rf .next
rm -rf node_modules/.cache

# 3. 构建生产版本
echo "🏗️ 构建生产版本..."
npm run build

# 4. 设置文件权限
echo "🔒 设置文件权限..."
chmod -R 755 public/uploads 2>/dev/null || true
chmod -R 644 public/uploads/* 2>/dev/null || true

# 5. 备份当前Nginx配置
echo "💾 备份Nginx配置..."
cp nginx.conf nginx.conf.backup.$(date +%Y%m%d_%H%M%S)

# 6. 应用优化后的Nginx配置
echo "⚙️ 应用优化Nginx配置..."
cp nginx-optimized.conf nginx.conf

# 7. 重启Nginx
echo "🔄 重启Nginx..."
nginx -t && nginx -s reload

# 8. 启动Next.js生产服务
echo "🎯 启动Next.js生产服务..."
NODE_ENV=production PORT=3001 npm start &

# 9. 等待服务启动
echo "⏳ 等待服务启动..."
sleep 5

# 10. 验证服务状态
echo "🔍 验证服务状态..."
if curl -f http://localhost:3001 > /dev/null 2>&1; then
    echo "✅ Next.js服务启动成功"
else
    echo "❌ Next.js服务启动失败"
    exit 1
fi

# 11. 测试图片上传API
echo "📸 测试图片上传API..."
if curl -f -X OPTIONS http://localhost:3001/api/upload > /dev/null 2>&1; then
    echo "✅ 上传API响应正常"
else
    echo "⚠️ 上传API可能需要进一步检查"
fi

echo "🎉 生产环境部署优化完成！"
echo ""
echo "📋 优化内容："
echo "  ✅ 文件权限设置优化"
echo "  ✅ Nginx静态文件处理优化"
echo "  ✅ CORS头配置完善"
echo "  ✅ HTTPS安全头配置"
echo "  ✅ 上传文件大小限制(10MB)"
echo "  ✅ 图片缓存策略优化"
echo ""
echo "🔗 访问地址："
echo "  🌐 HTTPS: https://YOUR_DOMAIN"
echo "  🔧 测试: https://YOUR_DOMAIN/test-upload"
echo ""
echo "如果图片仍无法显示，请检查："
echo "  1. 浏览器控制台错误信息"
echo "  2. Nginx错误日志: /www/wwwlogs/YOUR_DOMAIN.error.log"
echo "  3. 文件上传权限: ls -la public/uploads/"