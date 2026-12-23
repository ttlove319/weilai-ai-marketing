#!/bin/bash

echo "🔍 深度诊断图片访问问题"
echo "================================"

# 1. 检查Nginx实际配置
echo "⚙️ 检查Nginx实际配置:"
echo "当前活动的Nginx配置:"
sudo nginx -T 2>/dev/null | grep -A 20 -B 5 "server_name.*YOUR_DOMAIN" | head -30

echo ""
echo "检查Nginx是否加载了我们的配置:"
sudo nginx -T 2>/dev/null | grep -E "(root|server_name)" | grep -v "^#"

echo ""

# 2. 检查文件系统权限
echo "🔒 检查文件系统权限:"
UPLOAD_FILE="$(dirname "$0")/public/uploads/avatar-1767765169586-70390796.jpeg"
if [ -f "$UPLOAD_FILE" ]; then
    echo "文件详细信息:"
    ls -la "$UPLOAD_FILE"
    echo "文件内容类型:"
    file "$UPLOAD_FILE"
    echo "文件可读性测试:"
    if [ -r "$UPLOAD_FILE" ]; then
        echo "✅ 文件可读"
    else
        echo "❌ 文件不可读"
    fi
else
    echo "❌ 文件不存在: $UPLOAD_FILE"
fi

echo ""

# 3. 测试Nginx直接访问
echo "🌐 测试Nginx直接访问:"
echo "测试本地文件系统访问:"
sudo nginx -T 2>/dev/null | grep -E "location.*uploads" -A 10 || echo "未找到uploads配置"

echo ""
echo "通过Nginx测试图片访问:"
curl -s -I "http://localhost/uploads/avatar-1767765169586-70390796.jpeg" | head -5

echo ""
echo "通过HTTPS测试图片访问:"
curl -s -k -I "https://localhost/uploads/avatar-1767765169586-70390796.jpeg" | head -5

echo ""

# 4. 检查Nginx日志
echo "📋 检查Nginx日志:"
ACCESS_LOG="/www/wwwlogs/YOUR_DOMAIN.log"
ERROR_LOG="/www/wwwlogs/YOUR_DOMAIN.error.log"

echo "最近的访问日志:"
if [ -f "$ACCESS_LOG" ]; then
    tail -10 "$ACCESS_LOG" | grep "uploads"
else
    echo "访问日志文件不存在"
fi

echo ""
echo "最近的错误日志:"
if [ -f "$ERROR_LOG" ]; then
    tail -10 "$ERROR_LOG" | grep -E "(uploads|avatar)"
else
    echo "错误日志文件不存在"
fi

echo ""

# 5. 检查Next.js服务
echo "🚀 检查Next.js服务:"
echo "服务状态:"
if pgrep -f "next" > /dev/null; then
    echo "✅ Next.js进程正在运行"
    ps aux | grep -E "(next|node)" | grep -v grep | head -3
else
    echo "❌ Next.js进程未运行"
fi

echo ""
echo "端口监听状态:"
netstat -tlnp | grep -E ":300[01]" || ss -tlnp | grep -E ":300[01]" || echo "无法检测端口状态"

echo ""

# 6. 检查文件路径映射
echo "📁 检查文件路径映射:"
echo "Nginx配置的root路径:"
sudo nginx -T 2>/dev/null | grep -E "^\s*root" | head -5

echo ""
echo "实际的uploads目录:"
find /www/wwwroot/ -name "uploads" -type d 2>/dev/null | head -5

echo ""

# 7. 测试不同访问方式
echo "🧪 测试不同访问方式:"
echo "1. 直接文件系统访问:"
if [ -f "$UPLOAD_FILE" ]; then
    echo "文件存在，尝试读取前100字节:"
    head -c 100 "$UPLOAD_FILE" | xxd | head -2
else
    echo "文件不存在"
fi

echo ""
echo "2. 通过Next.js服务访问:"
curl -s -I "http://localhost:3001/uploads/avatar-1767765169586-70390796.jpeg" | head -3

echo ""
echo "3. 通过Nginx代理访问:"
curl -s -I "http://localhost/uploads/avatar-1767765169586-70390796.jpeg" | head -3

echo ""
echo "================================"
echo "🔧 诊断完成！"
echo ""
echo "常见问题排查:"
echo "1. 如果文件存在但Nginx返回404: 检查Nginx的root配置是否正确"
echo "2. 如果权限被拒绝: 检查文件和目录的读取权限"
echo "3. 如果Next.js服务无法访问: 检查服务是否运行和端口配置"
echo "4. 如果HTTPS有问题: 检查SSL证书配置"
echo "5. 如果CORS有问题: 检查响应头中的Access-Control-Allow-Origin"