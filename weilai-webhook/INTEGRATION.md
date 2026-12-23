# 集成指南：将握手API添加到现有Node.js应用

## 第一步：查看您的项目结构

首先，检查您的网站根目录结构：

```
您的网站根目录/
├── app.js 或 server.js 或 index.js  # 主应用文件
├── package.json                    # 依赖配置
├── routes/                         # 路由目录（可能有）
├── controllers/                    # 控制器目录（可能有）
├── models/                         # 模型目录（可能有）
└── config/                         # 配置目录（可能有）
```

## 第二步：放置文件

### 情况A：如果您有 `routes/` 目录
将 `article-webhook.js` 文件复制到 `routes/` 目录：

```bash
cp article-webhook.js /path/to/your/site/routes/
```

### 情况B：如果没有 `routes/` 目录
创建 `routes/` 目录，然后复制文件：

```bash
mkdir -p /path/to/your/site/routes
cp article-webhook.js /path/to/your/site/routes/
```

## 第三步：修改主应用文件

打开您的主应用文件（通常是 `app.js`、`server.js` 或 `index.js`），在适当位置添加以下代码：

### 添加位置：在路由配置部分

找到类似这样的代码段：

```javascript
// 现有路由配置
app.use('/api/users', userRoutes);
app.use('/api/posts', postRoutes);
// ... 其他路由
```

在这些路由后面添加：

```javascript
// 添加文章握手API路由
const articleWebhook = require('./routes/article-webhook');
app.use('/api/webhook/article', articleWebhook);
```

### 完整示例

如果您的 `app.js` 文件结构如下：

```javascript
const express = require('express');
const app = express();

// 中间件
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 数据库连接
const db = require('./config/database');

// 路由导入
const userRoutes = require('./routes/users');
const postRoutes = require('./routes/posts');

// 路由使用
app.use('/api/users', userRoutes);
app.use('/api/posts', postRoutes);

// 在这里添加文章握手API
const articleWebhook = require('./routes/article-webhook');
app.use('/api/webhook/article', articleWebhook);

// 错误处理
app.use((err, req, res, next) => {
  // 错误处理
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`服务器运行在端口 ${PORT}`);
});
```

## 第四步：配置环境变量

### 1. 找到您的 `.env` 文件
如果您的项目使用 `.env` 文件，打开它。

如果没有 `.env` 文件，可以创建：

```bash
cd /path/to/your/site
cp .env.example .env  # 如果有示例文件
# 或者
touch .env
```

### 2. 添加API密钥
在 `.env` 文件中添加：

```bash
# 文章发布API密钥
ARTICLE_API_KEY=您的安全密钥
```

### 3. 生成API密钥
在服务器上运行：

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

复制输出的密钥，替换 `.env` 文件中的 `您的安全密钥`。

## 第五步：配置数据库

### 1. 检查是否有articles表
登录MySQL：

```bash
mysql -u 用户名 -p 数据库名
```

检查表：

```sql
SHOW TABLES LIKE 'articles';
DESCRIBE articles;
```

### 2. 如果没有表，创建它
执行提供的SQL文件：

```bash
mysql -u 用户名 -p 数据库名 < sql/articles-table.sql
```

或者手动执行SQL语句。

## 第六步：测试集成

### 1. 重启服务
根据您的部署方式：

```bash
# 使用PM2
pm2 restart 您的应用名

# 使用systemd
sudo systemctl restart 您的服务

# 直接运行
npm start
```

### 2. 测试健康检查
```bash
curl http://localhost:3000/api/webhook/article/health
```

应该返回：
```json
{"status":"healthy","service":"article-webhook","timestamp":"..."}
```

### 3. 测试认证（需要API密钥）
```bash
# 先获取API密钥
API_KEY=$(grep ARTICLE_API_KEY .env | cut -d '=' -f2)

curl -X GET http://localhost:3000/api/webhook/article \
  -H "Authorization: Bearer $API_KEY"
```

应该返回API信息。

## 第七步：告诉我配置信息

集成完成后，请告诉我：

1. **API端点地址**：`https://www.weilai.wang/api/webhook/article`
2. **API密钥**：您在 `.env` 文件中设置的密钥
3. **是否有articles表**：是否已存在或已创建

## 故障排除

### 问题：路由导入失败
**错误**：`Cannot find module './routes/article-webhook'`

**解决**：确保文件路径正确。如果您的路由在其他目录，调整路径：

```javascript
const articleWebhook = require('./路径/to/article-webhook');
```

### 问题：数据库连接失败
**错误**：数据库相关错误

**解决**：
1. 检查数据库配置
2. 确保数据库服务运行
3. 检查用户权限

### 问题：API密钥无效
**错误**：401认证失败

**解决**：
1. 确保 `.env` 文件中的 `ARTICLE_API_KEY` 已设置
2. 重启服务使环境变量生效
3. 检查请求头格式

## 支持

如果您遇到问题，请提供：
1. 错误信息
2. 您的 `app.js` 文件结构
3. 数据库表结构

我会帮您调整代码以适应您的项目结构。