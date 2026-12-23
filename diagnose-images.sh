#!/bin/bash

echo "🔍 快速诊断图片访问问题"
echo "================================"

# 1. 检查文件是否存在
echo "📁 检查文件存在性:"
TEST_FILE="$(dirname "$0")/public/uploads/avatar-1767765169586-70390796.jpeg"
if [ -f "$TEST_FILE" ]; then
    echo "✅ 文件存在: $TEST_FILE"
    echo "📊 文件大小: $(ls -lh $TEST_FILE | awk '{print $5}')"
    echo "🔒 文件权限: $(ls -l $TEST_FILE | awk '{print $1}')"
else
    echo "❌ 文件不存在: $TEST_FILE"
fi

echo ""

# 2. 检查目录权限
echo "📂 检查目录权限:"
UPLOAD_DIR="$(dirname "$0")/public/uploads"
if [ -d "$UPLOAD_DIR" ]; then
    echo "✅ 目录存在: $UPLOAD_DIR"
    echo "🔒 目录权限: $(ls -ld $UPLOAD_DIR | awk '{print $1}')"
    echo "👤 目录所有者: $(ls -ld $UPLOAD_DIR | awk '{print $3}':'{print $4}')"
else
    echo "❌ 目录不存在: $UPLOAD_DIR"
fi

echo ""

# 3. 检查Nginx配置
echo "⚙️ 检查Nginx配置:"
NGINX_CONF="$(dirname "$0")/nginx.conf"
if [ -f "$NGINX_CONF" ]; then
    echo "✅ Nginx配置文件存在"
    echo "🏠 配置的根目录:"
    grep "root" $NGINX_CONF | head -1
    echo "🌐 配置的域名:"
    grep "server_name" $NGINX_CONF
else
    echo "❌ Nginx配置文件不存在"
fi

echo ""

# 4. 检查服务状态
echo "🚀 检查服务状态:"
echo "Next.js服务 (端口3001):"
if netstat -tlnp 2>/dev/null | grep -q ":3001"; then
    echo "✅ 服务正在运行"
    netstat -tlnp | grep ":3001"
else
    echo "❌ 服务未运行"
fi

echo ""

# 5. 测试本地访问
echo "🧪 测试本地访问:"
echo "HTTP访问测试:"
curl -s -o /dev/null -w "状态: %{http_code}, 时间: %{time_total}s, 大小: %{size_download} bytes\n" http://localhost:3001/

echo "HTTPS访问测试:"
curl -s -k -o /dev/null -w "状态: %{http_code}, 时间: %{time_total}s, 大小: %{size_download} bytes\n" https://localhost/

echo ""

# 6. 测试图片访问
echo "🖼️ 测试图片访问:"
TEST_IMAGE="/uploads/avatar-1767765169586-70390796.jpeg"
echo "本地HTTP测试:"
curl -s -o /dev/null -w "状态: %{http_code}, 内容类型: %{content_type}\n" "http://localhost:3001$TEST_IMAGE"

echo "本地HTTPS测试:"
curl -s -k -o /dev/null -w "状态: %{http_code}, 内容类型: %{content_type}\n" "https://localhost$TEST_IMAGE"

echo ""

# 7. 检查Nginx错误日志
echo "📋 最近的Nginx错误:"
NGINX_ERROR_LOG="/www/wwwlogs/YOUR_DOMAIN.error.log"
if [ -f "$NGINX_ERROR_LOG" ]; then
    echo "最近的5条错误:"
    tail -5 $NGINX_ERROR_LOG
else
    echo "错误日志文件不存在"
fi

echo ""
echo "================================"
echo "🔧 诊断完成！"
echo ""
echo "如果发现问题:"
echo "1. 文件权限问题: chmod 644 文件路径"
echo "2. 目录权限问题: chmod 755 目录路径"
echo "3. 服务未运行: 启动Next.js服务"
echo "4. Nginx配置错误: 检查并修复nginx.conf"
echo "5. 端口冲突: 检查3001端口是否被占用"