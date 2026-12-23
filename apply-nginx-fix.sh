#!/bin/bash
cp /www/server/panel/vhost/nginx/www.weilai.wang.conf /www/server/panel/vhost/nginx/www.weilai.wang.conf.bak
cp /www/wwwroot/www.weilai.wang/nginx-fixed.conf /www/server/panel/vhost/nginx/www.weilai.wang.conf
nginx -s reload
echo "Nginx configuration updated and reloaded."
