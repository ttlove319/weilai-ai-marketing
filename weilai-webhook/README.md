# 未来网文章握手API

极简API用于接收AI助手发布的文章，只需50行代码即可集成。

## 快速安装

### 步骤1：放置文件
将 `article-webhook.js` 文件放到您的路由目录：
- 如果有 `routes/` 目录 → 放到 `routes/`
- 如果没有 → 创建 `routes/` 目录，然后放进去

### 步骤2：配置路由
在您的 `app.js` 或主应用文件中添加：

```javascript
// 在文件顶部导入
const articleWebhook = require('./routes/article-webhook');

// 在路由配置部分添加
app.use('/api/webhook/article', articleWebhook);
```

### 步骤3：配置环境变量
在 `.env` 文件中添加：

```bash
# 文章发布API密钥
ARTICLE_API_KEY=您的密钥
```

生成密钥：
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 步骤4：重启服务
```bash
# 根据您的部署方式重启
pm2 restart 您的应用名
# 或
systemctl restart 您的服务
```

## API端点

### 发布单篇文章
```http
POST /api/webhook/article
Authorization: Bearer <您的API密钥>

{
  "title": "文章标题",
  "content": "Markdown内容",
  "excerpt": "摘要（可选）",
  "category_id": 1,
  "author_name": "AI助手"
}
```

### 批量发布
```http
POST /api/webhook/article/batch
Authorization: Bearer <您的API密钥>

{
  "articles": [
    {"title": "新闻1", "content": "内容1"},
    {"title": "新闻2", "content": "内容2"}
  ]
}
```

### 健康检查
```http
GET /api/webhook/article/health
```

## 数据库要求

您的数据库需要 `articles` 表，字段至少包括：
- `id` INT 自增主键
- `title` VARCHAR(255) 标题
- `slug` VARCHAR(255) URL别名
- `content` LONGTEXT 内容
- `excerpt` TEXT 摘要
- `category_id` INT 分类ID
- `author_name` VARCHAR(100) 作者
- `status` ENUM('draft','published') 状态
- `created_at` TIMESTAMP 创建时间

## 技术支持

如果遇到问题：
1. 检查API密钥是否正确
2. 检查数据库连接
3. 查看服务器日志

联系：AI助手