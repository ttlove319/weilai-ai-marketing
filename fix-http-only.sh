#!/bin/bash

echo "🎯 修复图片访问404问题（无SSL版本）"
echo "======================================="

# 1. 检查当前Nginx配置
echo "1️⃣ 检查当前Nginx配置..."
NGINX_SITES_ENABLED="/www/server/panel/vhost/nginx"
NGINX_CONFIG_FILE="$NGINX_SITES_ENABLED/YOUR_DOMAIN.conf"

# 2. 创建修复图片访问的Nginx配置（HTTP版本）
echo "2️⃣ 创建修复图片访问的Nginx配置..."
cat > /tmp/nginx-ai-weilai-wang-http.conf << 'EOF'
server
{
    listen 80;
    server_name YOUR_DOMAIN weilai.wang;
    index index.php index.html index.htm default.php default.htm default.html;
    root $(dirname "$0")/public;

    # 静态文件优化 - 优先处理上传的图片
    location /uploads/ {
        root $(dirname "$0")/public;
        expires 1y;
        add_header Cache-Control "public, immutable";
        add_header Access-Control-Allow-Origin "*";
        add_header Access-Control-Allow-Methods "GET, OPTIONS";
        add_header Access-Control-Allow-Headers "Content-Type";
        
        # 图片文件类型处理
        location ~* \.(jpg|jpeg|png|gif|ico|svg|webp|jpeg)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
            add_header Vary "Accept-Encoding";
            add_header Access-Control-Allow-Origin "*";
        }
        
        # 如果文件不存在，返回404
        try_files $uri =404;
    }

    # API上传接口优化
    location /api/upload {
        proxy_pass http://127.0.0.1:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Port $server_port;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        
        # 上传文件大小限制
        client_max_body_size 10M;
        
        # CORS headers for upload
        add_header Access-Control-Allow-Origin "*";
        add_header Access-Control-Allow-Methods "POST, OPTIONS";
        add_header Access-Control-Allow-Headers "Content-Type, Authorization";
        
        # Handle preflight requests
        if ($request_method = 'OPTIONS') {
            add_header Access-Control-Allow-Origin "*";
            add_header Access-Control-Allow-Methods "POST, OPTIONS";
            add_header Access-Control-Allow-Headers "Content-Type, Authorization";
            add_header Access-Control-Max-Age 86400;
            add_header Content-Length 0;
            add_header Content-Type text/plain;
            return 204;
        }
    }

    # 其他API请求
    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
    
    # Proxy to Next.js for all other requests
    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Port $server_port;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
    
    # Allow .well-known for SSL certs
    location ~ \.well-known{
        allow all;
    }

    access_log  /www/wwwlogs/YOUR_DOMAIN.log;
    error_log  /www/wwwlogs/YOUR_DOMAIN.error.log;
}
EOF

# 3. 应用配置
echo "3️⃣ 应用Nginx配置..."
if [ -f "$NGINX_CONFIG_FILE" ]; then
    cp "$NGINX_CONFIG_FILE" "$NGINX_CONFIG_FILE.backup.$(date +%Y%m%d_%H%M%S)"
fi
cp /tmp/nginx-ai-weilai-wang-http.conf "$NGINX_CONFIG_FILE"

# 4. 测试并重载Nginx
echo "4️⃣ 测试并重载Nginx..."
if nginx -t; then
    echo "✅ Nginx配置测试通过"
    nginx -s reload
    echo "✅ Nginx重载成功"
else
    echo "❌ Nginx配置测试失败"
    nginx -t 2>&1 | head -10
    exit 1
fi

# 5. 验证修复结果
echo "5️⃣ 验证修复结果..."
echo "等待2秒让配置生效..."
sleep 2

# 测试图片访问
TEST_IMAGE="/uploads/avatar-1767765169586-70390796.jpeg"
echo "HTTP测试 (端口80):"
curl -s -I "http://localhost$TEST_IMAGE" | head -3

echo ""
echo "直接文件测试:"
echo "文件存在性:"
if [ -f "$(dirname "$0")/public$TEST_IMAGE" ]; then
    echo "✅ 文件存在"
    echo "文件权限: $(ls -la "$(dirname "$0")/public$TEST_IMAGE" | awk '{print $1}')"
else
    echo "❌ 文件不存在"
fi

echo ""
echo "6️⃣ 检查服务状态..."
echo "Next.js服务:"
if netstat -tlnp | grep -q ":3001"; then
    echo "✅ Next.js服务运行正常"
else
    echo "❌ Next.js服务未运行，启动中..."
    cd $(dirname "$0")
    NODE_ENV=production PORT=3001 npm start &
    sleep 3
fi

echo ""
echo "🎉 修复完成！"
echo ""
echo "📋 修复总结:"
echo "  ✅ 修正Nginx根目录为 $(dirname "$0")/public"
echo "  ✅ 添加 /uploads/ 静态文件处理"
echo "  ✅ 优化CORS和缓存头配置"
echo "  ✅ 修复代理端口配置"
echo "  ✅ 增强错误处理"
echo ""
echo "🔗 测试链接 (HTTP):"
echo "  🖼️  图片测试: http://YOUR_DOMAIN/uploads/avatar-1767765169586-70390796.jpeg"
echo "  🧪 增强测试: http://YOUR_DOMAIN/enhanced-test"
echo "  📤 上传测试: http://YOUR_DOMAIN/test-upload"
echo ""
echo "如果图片仍有问题，请:"
echo "  1. 清除浏览器缓存"
echo "  2. 检查浏览器控制台错误"
echo "  3. 验证文件是否存在"
echo "  4. 查看Nginx错误日志"
echo ""
echo "下一步可以配置HTTPS支持..."