// 示例：如何在您的主应用文件中添加握手API

// 假设您的 app.js 文件结构如下：

const express = require('express');
const app = express();

// ... 现有中间件配置 ...

// ... 现有数据库连接 ...

// ===== 在这里添加文章握手API =====

// 1. 导入握手API路由
const articleWebhook = require('./routes/article-webhook');

// 2. 在现有路由后面添加这行代码
app.use('/api/webhook/article', articleWebhook);

// ===== 添加位置示例 =====

// 典型位置：在现有路由后面，错误处理前面
// app.use('/api/users', userRoutes);
// app.use('/api/posts', postRoutes);
// app.use('/api/webhook/article', articleWebhook);  // ← 添加在这里
// app.use(errorHandler);

// 注意：如果您使用路由前缀，确保路径不冲突
// 例如，如果已有 /api/webhook 路由，考虑使用不同路径
