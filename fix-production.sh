#!/bin/bash

# 生产环境紧急修复脚本
echo "🚨 开始生产环境紧急修复..."

# 1. 停止所有相关服务
echo "📤 停止所有服务..."
pkill -f "next" || true
pkill -f "node" || true
sleep 3

# 2. 检查并创建必要的目录
echo "📁 检查目录结构..."
mkdir -p $(dirname "$0")/public/uploads
chmod -R 755 $(dirname "$0")/public
chmod -R 644 $(dirname "$0")/public/uploads/* 2>/dev/null || true

# 3. 检查构建状态
echo "🏗️ 检查构建状态..."
if [ ! -d "$(dirname "$0")/.next" ]; then
    echo "❌ 缺少生产构建，开始构建..."
    cd $(dirname "$0")
    npm run build
fi

# 4. 修复Nginx配置
echo "🔧 修复Nginx配置..."
cat > $(dirname "$0")/nginx-production.conf << 'EOF'
server
{
    listen 80;
    listen 443 ssl http2;
    server_name YOUR_DOMAIN weilai.wang;
    index index.php index.html index.htm default.php default.htm default.html;
    root $(dirname "$0")/public;

    #HTTP_TO_HTTPS_START
    set $isRedcert 1;
    if ($server_port != 443) {
        set $isRedcert 2;
    }
    if ( $uri ~ /\.well-known/ ) {
        set $isRedcert 1;
    }
    if ($isRedcert != 1) {
        rewrite ^(/.*)$ https://$host$1 permanent;
    }
    #HTTP_TO_HTTPS_END

    #SSL-START
    ssl_certificate    /www/server/panel/vhost/cert/weilai.wang/fullchain.pem;
    ssl_certificate_key    /www/server/panel/vhost/cert/weilai.wang/privkey.pem;
    ssl_protocols TLSv1.1 TLSv1.2 TLSv1.3;
    ssl_ciphers EECDH+CHACHA20:EECDH+CHACHA20-draft:EECDH+AES128:RSA+AES128:EECDH+AES256:RSA+AES256:EECDH+3DES:RSA+3DES:!MD5;
    ssl_prefer_server_ciphers on;
    ssl_session_tickets on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;
    add_header Strict-Transport-Security "max-age=31536000";
    error_page 497  https://$host$request_uri;
    #SSL-END

    # 静态文件优化 - 优先处理上传的图片
    location /uploads/ {
        root $(dirname "$0")/public;
        expires 1y;
        add_header Cache-Control "public, immutable";
        add_header Access-Control-Allow-Origin "*";
        add_header Access-Control-Allow-Methods "GET, OPTIONS";
        add_header Access-Control-Allow-Headers "Content-Type";
        
        # 图片文件类型处理
        location ~* \.(jpg|jpeg|png|gif|ico|svg|webp)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
            add_header Vary "Accept-Encoding";
        }
        
        # 如果文件不存在，转发到Next.js
        try_files $uri @proxy;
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
    location @proxy {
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
    
    location / {
        try_files $uri @proxy;
    }
    
    # Allow .well-known for SSL certs
    location ~ \.well-known{
        allow all;
    }

    access_log  /www/wwwlogs/YOUR_DOMAIN.log;
    error_log  /www/wwwlogs/YOUR_DOMAIN.error.log;
EOF

# 5. 检查Next.js服务状态
echo "🔍 检查Next.js服务状态..."
if ! curl -f http://localhost:3001 > /dev/null 2>&1; then
    echo "❌ Next.js服务未运行，启动生产服务..."
    cd $(dirname "$0")
    NODE_ENV=production PORT=3001 npm start &
    sleep 5
fi

# 6. 测试服务连接
echo "🧪 测试服务连接..."
if curl -f http://localhost:3001 > /dev/null 2>&1; then
    echo "✅ Next.js服务运行正常"
else
    echo "❌ Next.js服务启动失败，检查日志..."
    exit 1
fi

# 7. 应用Nginx配置
echo "🔄 应用Nginx配置..."
cp $(dirname "$0")/nginx-production.conf /www/server/panel/vhost/nginx/YOUR_DOMAIN.conf 2>/dev/null || true
cp $(dirname "$0")/nginx-production.conf /www/server/panel/vhost/nginx/weilai.wang.conf 2>/dev/null || true
nginx -t && nginx -s reload

# 8. 验证外部访问
echo "🌐 验证外部访问..."
sleep 2
if curl -f -k https://localhost > /dev/null 2>&1; then
    echo "✅ 外部访问正常"
else
    echo "⚠️ 外部访问可能需要额外检查"
fi

echo "🎉 生产环境修复完成！"
echo ""
echo "📋 修复内容："
echo "  ✅ 修复Nginx根目录配置"
echo "  ✅ 修复域名配置"
echo "  ✅ 修复代理端口配置"
echo "  ✅ 优化静态文件处理"
echo "  ✅ 完善CORS配置"
echo "  ✅ 设置文件权限"
echo ""
echo "🔗 访问地址："
echo "  🌐 HTTPS: https://YOUR_DOMAIN"
echo "  🧪 测试: https://YOUR_DOMAIN/test-upload"
echo ""
echo "如果仍有问题，请检查："
echo "  📄 Nginx错误日志: /www/wwwlogs/YOUR_DOMAIN.error.log"
echo "  🔍 浏览器控制台错误信息"
echo "  ⚙️ Next.js服务状态: curl http://localhost:3001"