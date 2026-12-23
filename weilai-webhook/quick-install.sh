#!/bin/bash

echo "🚀 快速安装未来网握手API"

# 检查是否在网站根目录
if [ ! -f "package.json" ]; then
    echo "❌ 错误: 请在网站根目录运行此脚本"
    echo "提示: 您的网站根目录应该有 package.json 文件"
    exit 1
fi

# 创建routes目录（如果不存在）
mkdir -p routes

# 复制握手API文件
if [ -f "article-webhook.js" ]; then
    cp article-webhook.js routes/
    echo "✅ 复制 article-webhook.js 到 routes/ 目录"
else
    echo "❌ 错误: 找不到 article-webhook.js 文件"
    exit 1
fi

# 显示下一步操作
echo ""
echo "📋 下一步手动操作:"
echo "1. 打开您的主应用文件 (app.js, server.js 或 index.js)"
echo "2. 在路由配置部分添加:"
echo "   const articleWebhook = require('./routes/article-webhook');"
echo "   app.use('/api/webhook/article', articleWebhook);"
echo ""
echo "3. 在 .env 文件中添加:"
echo "   ARTICLE_API_KEY=您的安全密钥"
echo ""
echo "4. 生成API密钥:"
echo "   node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\""
echo ""
echo "5. 重启服务"
echo ""
echo "完成后，告诉我 API端点 和 API密钥，我将配置自动发布任务。"
