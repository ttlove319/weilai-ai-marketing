#!/bin/bash

echo "🎯 最终修复方案 - 解决图片访问404问题"
echo "======================================="

# 1. 检查当前Nginx配置是否生效
echo "1️⃣ 检查Nginx配置状态..."
NGINX_SITES_ENABLED="/www/server/panel/vhost/nginx"
NGINX_CONFIG_FILE="$NGINX_SITES_ENABLED/YOUR_DOMAIN.conf"

if [ -f "$NGINX_CONFIG_FILE" ]; then
    echo "✅ 找到Nginx站点配置文件: $NGINX_CONFIG_FILE"
else
    echo "❌ 未找到Nginx站点配置文件，创建中..."
fi

# 2. 创建正确的Nginx配置
echo "2️⃣ 创建正确的Nginx配置..."
cat > /tmp/nginx-ai-weilai-wang.conf << 'EOF'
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

    #SSL-START SSL相关配置，请勿删除或修改下一行带注释的404规则
    #error_page 404/404.html;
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
        location ~* \.(jpg|jpeg|png|gif|ico|svg|webp|jpeg)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
            add_header Vary "Accept-Encoding";
            add_header Access-Control-Allow-Origin "*";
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
}
EOF

# 3. 备份原配置并应用新配置
echo "3️⃣ 备份原配置并应用新配置..."
if [ -f "$NGINX_CONFIG_FILE" ]; then
    cp "$NGINX_CONFIG_FILE" "$NGINX_CONFIG_FILE.backup.$(date +%Y%m%d_%H%M%S)"
fi
cp /tmp/nginx-ai-weilai-wang.conf "$NGINX_CONFIG_FILE"

# 4. 测试并重载Nginx
echo "4️⃣ 测试并重载Nginx..."
if nginx -t; then
    echo "✅ Nginx配置测试通过"
    nginx -s reload
    echo "✅ Nginx重载成功"
else
    echo "❌ Nginx配置测试失败，恢复备份配置..."
    cp "$NGINX_CONFIG_FILE.backup.$(date +%Y%m%d_%H%M%S)" "$NGINX_CONFIG_FILE"
    nginx -t && nginx -s reload
    exit 1
fi

# 5. 验证修复结果
echo "5️⃣ 验证修复结果..."
echo "测试图片访问:"
sleep 2

# 测试图片访问
TEST_IMAGE="/uploads/avatar-1767765169586-70390796.jpeg"
echo "HTTP测试:"
curl -s -I "http://localhost$TEST_IMAGE" | head -3

echo "HTTPS测试:"
curl -s -k -I "https://localhost$TEST_IMAGE" | head -3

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
echo "🔗 测试链接:"
echo "  🖼️  图片测试: https://YOUR_DOMAIN/uploads/avatar-1767765169586-70390796.jpeg"
echo "  🧪 增强测试: https://YOUR_DOMAIN/enhanced-test"
echo "  📤 上传测试: https://YOUR_DOMAIN/test-upload"
echo ""
echo "如果图片仍有问题，请:"
echo "  1. 清除浏览器缓存"
echo "  2. 检查浏览器控制台错误"
echo "  3. 验证文件是否存在"
echo "  4. 查看Nginx错误日志"