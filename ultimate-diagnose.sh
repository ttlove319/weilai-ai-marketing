#!/bin/bash

echo "🔍 终极诊断 - 找出真正的根目录"
echo "================================="

# 1. 检查Nginx实际配置
echo "1️⃣ 检查Nginx实际配置:"
echo "当前加载的配置文件:"
sudo nginx -T 2>/dev/null | grep -E "server_name.*YOUR_DOMAIN" -A 20 | grep -E "(root|listen|server_name)" | head -10

echo ""
echo "所有root指令:"
sudo nginx -T 2>/dev/null | grep -E "^\s*root\s" | sort | uniq

echo ""

# 2. 检查文件路径
echo "2️⃣ 检查文件路径:"
TEST_FILE="uploads/avatar-1767765169586-70390796.jpeg"
echo "测试文件: $TEST_FILE"
echo "绝对路径: $(dirname "$0")/public/$TEST_FILE"

if [ -f "$(dirname "$0")/public/$TEST_FILE" ]; then
    echo "✅ 文件存在"
    ls -la "$(dirname "$0")/public/$TEST_FILE"
else
    echo "❌ 文件不存在"
fi

echo ""

# 3. 测试不同的根目录
echo "3️⃣ 测试不同的根目录路径:"

ROOT_DIRS=(
    "$(dirname "$0")"
    "$(dirname "$0")/public" 
    "/www/wwwroot/weilai.wang"
    "/www/wwwroot"
)

for root_dir in "${ROOT_DIRS[@]}"; do
    echo "测试根目录: $root_dir"
    if [ -f "$root_dir/$TEST_FILE" ]; then
        echo "  ✅ 文件存在"
        echo "  文件权限: $(ls -la "$root_dir/$TEST_FILE" | awk '{print $1}')"
    else
        echo "  ❌ 文件不存在"
    fi
done

echo ""

# 4. 检查Nginx日志
echo "4️⃣ 检查Nginx访问日志:"
LOG_FILE="/www/wwwlogs/YOUR_DOMAIN.log"
if [ -f "$LOG_FILE" ]; then
    echo "最近的图片访问记录:"
    tail -20 "$LOG_FILE" | grep -E "(uploads|avatar)" | tail -5
else
    echo "访问日志文件不存在"
fi

echo ""

# 5. 检查Nginx错误日志
echo "5️⃣ 检查Nginx错误日志:"
ERROR_LOG="/www/wwwlogs/YOUR_DOMAIN.error.log"
if [ -f "$ERROR_LOG" ]; then
    echo "最近的错误:"
    tail -10 "$ERROR_LOG" | grep -E "(open|failed|uploads)" | tail -3
else
    echo "错误日志文件不存在"
fi

echo ""

# 6. 检查实际的Nginx配置
echo "6️⃣ 检查实际的Nginx配置:"
NGINX_SITES="/www/server/panel/vhost/nginx"
if [ -d "$NGINX_SITES" ]; then
    echo "可用的站点配置:"
    ls -la "$NGINX_SITES" | grep -E "(ai|weilai)"
    
    echo ""
    echo "YOUR_DOMAIN配置内容:"
    if [ -f "$NGINX_SITES/YOUR_DOMAIN.conf" ]; then
        grep -E "(root|server_name|location)" "$NGINX_SITES/YOUR_DOMAIN.conf" | head -10
    else
        echo "配置文件不存在"
    fi
else
    echo "Nginx站点目录不存在"
fi

echo ""

# 7. 测试通过Next.js访问
echo "7️⃣ 测试通过Next.js直接访问:"
echo "Next.js服务测试:"
curl -s -I "http://localhost:3001/$TEST_FILE" | head -3

echo ""
echo "代理测试:"
curl -s -I "http://localhost/$TEST_FILE" | head -3

echo ""
echo "================================"
echo "🔧 诊断完成！"
echo ""
echo "根据诊断结果，建议:"
echo "1. 如果文件在/public/uploads/但Nginx找不到，说明root目录配置错误"
echo "2. 如果Nginx日志显示open() failed，检查文件权限和路径"
echo "3. 如果Next.js也返回404，检查Next.js的静态文件处理"
echo "4. 确认哪个配置文件真正生效"
echo "5. 检查是否有其他location块覆盖了/uploads路径"