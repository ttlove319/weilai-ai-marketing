/**
 * 未来网文章握手API
 * 极简版本，只需集成到现有Node.js应用
 */

const express = require('express');
const router = express.Router();

// 注意：这里假设您已经有数据库连接
// 请根据您的实际情况修改数据库导入方式

// 常见数据库连接方式示例：
// 方式1: 使用现有数据库连接（mysql2）
// const db = require('../config/database'); // 您的数据库连接

// 方式2: 如果没有现有连接，可以使用环境变量创建
let db;
try {
  // 尝试导入您现有的数据库连接
  db = require('../config/database');
} catch (error) {
  // 如果不存在，创建一个简单的连接
  const mysql = require('mysql2/promise');
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'weilai',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });
  db = { execute: (...args) => pool.execute(...args) };
  console.log('使用环境变量创建的数据库连接');
}

/**
 * API密钥验证中间件
 */
const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader) {
    return res.status(401).json({ 
      error: '未提供认证信息',
      message: '请在请求头中添加 Authorization: Bearer <您的API密钥>' 
    });
  }
  
  // 支持 Bearer Token 和 API-Key 两种格式
  let apiKey;
  if (authHeader.startsWith('Bearer ')) {
    apiKey = authHeader.substring(7).trim();
  } else if (authHeader.startsWith('API-Key ')) {
    apiKey = authHeader.substring(8).trim();
  } else {
    apiKey = authHeader.trim();
  }
  
  const validKey = process.env.ARTICLE_API_KEY;
  
  if (!validKey) {
    console.error('错误：未配置 ARTICLE_API_KEY 环境变量');
    return res.status(500).json({ 
      error: '服务器配置错误',
      message: '请联系管理员配置API密钥' 
    });
  }
  
  if (apiKey !== validKey) {
    console.warn(`API密钥验证失败: ${apiKey.substring(0, 8)}...`);
    return res.status(401).json({ 
      error: '认证失败', 
      message: '无效的API密钥' 
    });
  }
  
  console.log(`API请求认证通过: ${req.method} ${req.path}`);
  next();
};

/**
 * 生成URL友好的slug
 */
function generateSlug(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]/g, '-')  // 支持中文
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 100);
}

/**
 * 生成文章摘要
 */
function generateExcerpt(content, length = 200) {
  const plainText = content
    .replace(/[#*`\[\]]/g, '')
    .replace(/\n+/g, ' ')
    .trim();
    
  if (plainText.length <= length) {
    return plainText;
  }
  
  return plainText.substring(0, length) + '...';
}

/**
 * 发布单篇文章
 */
router.post('/', authMiddleware, async (req, res) => {
  try {
    const article = req.body;
    
    // 验证必要字段
    if (!article.title || !article.content) {
      return res.status(400).json({ 
        error: '缺少必要字段',
        required: ['title', 'content'],
        received: Object.keys(article)
      });
    }
    
    // 生成slug（确保唯一性）
    let slug = generateSlug(article.title);
    
    // 检查slug是否已存在
    try {
      const [existing] = await db.execute(
        'SELECT id FROM articles WHERE slug = ? LIMIT 1',
        [slug]
      );
      
      if (existing.length > 0) {
        // 如果已存在，添加时间戳
        const timestamp = Date.now().toString().slice(-6);
        slug = `${slug}-${timestamp}`;
      }
    } catch (error) {
      // 如果表不存在或其他错误，继续使用原始slug
      console.warn('检查slug时出错:', error.message);
    }
    
    // 准备插入数据
    const insertData = {
      title: article.title,
      slug: slug,
      content: article.content,
      excerpt: article.excerpt || generateExcerpt(article.content),
      category_id: article.category_id || 1,
      author_name: article.author_name || 'AI助手',
      status: article.status || 'published',
      created_at: new Date()
    };
    
    // 执行插入（根据您的表结构调整SQL）
    const sql = `
      INSERT INTO articles (title, slug, content, excerpt, category_id, author_name, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    const [result] = await db.execute(sql, [
      insertData.title,
      insertData.slug,
      insertData.content,
      insertData.excerpt,
      insertData.category_id,
      insertData.author_name,
      insertData.status,
      insertData.created_at
    ]);
    
    const articleId = result.insertId;
    
    res.json({
      success: true,
      message: '文章发布成功',
      data: {
        id: articleId,
        title: insertData.title,
        slug: insertData.slug,
        url: `https://www.weilai.wang/articles/${insertData.slug}`,
        created_at: insertData.created_at
      }
    });
    
  } catch (error) {
    console.error('文章发布错误:', error);
    
    // 根据错误类型返回不同的状态码
    let statusCode = 500;
    let errorMessage = error.message;
    
    if (error.code === 'ER_NO_SUCH_TABLE') {
      statusCode = 500;
      errorMessage = '数据库表不存在，请创建articles表';
    } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      statusCode = 500;
      errorMessage = '数据库连接失败，请检查数据库配置';
    } else if (error.code === 'ER_DUP_ENTRY') {
      statusCode = 409;
      errorMessage = '文章已存在（slug重复）';
    }
    
    res.status(statusCode).json({
      error: '发布失败',
      message: errorMessage,
      ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
    });
  }
});

/**
 * 批量发布文章
 */
router.post('/batch', authMiddleware, async (req, res) => {
  try {
    const articles = req.body.articles;
    
    if (!Array.isArray(articles) || articles.length === 0) {
      return res.status(400).json({ 
        error: '无效的请求',
        message: 'articles必须是包含至少一个元素的数组'
      });
    }
    
    if (articles.length > 10) {
      return res.status(400).json({
        error: '批量操作限制',
        message: '单次最多发布10篇文章'
      });
    }
    
    const results = [];
    
    for (const article of articles) {
      try {
        // 验证必要字段
        if (!article.title || !article.content) {
          results.push({
            success: false,
            title: article.title || '未命名文章',
            error: '缺少title或content字段'
          });
          continue;
        }
        
        // 生成slug
        let slug = generateSlug(article.title);
        
        // 准备数据
        const insertData = {
          title: article.title,
          slug: slug,
          content: article.content,
          excerpt: article.excerpt || generateExcerpt(article.content),
          category_id: article.category_id || 1,
          author_name: article.author_name || 'AI助手',
          status: article.status || 'published',
          created_at: new Date()
        };
        
        // 执行插入
        const sql = `
          INSERT INTO articles (title, slug, content, excerpt, category_id, author_name, status, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;
        
        const [result] = await db.execute(sql, [
          insertData.title,
          insertData.slug,
          insertData.content,
          insertData.excerpt,
          insertData.category_id,
          insertData.author_name,
          insertData.status,
          insertData.created_at
        ]);
        
        results.push({
          success: true,
          id: result.insertId,
          title: insertData.title,
          slug: insertData.slug
        });
        
      } catch (error) {
        results.push({
          success: false,
          title: article.title || '未命名文章',
          error: error.message
        });
      }
    }
    
    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;
    
    res.status(207).json({ // 207 Multi-Status
      success: true,
      message: `批量发布完成，成功: ${successful}, 失败: ${failed}`,
      results: results,
      summary: {
        total: articles.length,
        successful: successful,
        failed: failed
      }
    });
    
  } catch (error) {
    console.error('批量发布错误:', error);
    res.status(500).json({
      error: '批量发布失败',
      message: error.message
    });
  }
});

/**
 * 健康检查
 */
router.get('/health', async (req, res) => {
  try {
    // 检查数据库连接
    await db.execute('SELECT 1');
    
    res.json({
      status: 'healthy',
      service: 'article-webhook',
      timestamp: new Date().toISOString(),
      version: '1.0.0'
    });
    
  } catch (error) {
    console.error('健康检查失败:', error);
    res.status(503).json({
      status: 'unhealthy',
      service: 'article-webhook',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * API信息
 */
router.get('/', (req, res) => {
  res.json({
    name: '未来网文章握手API',
    version: '1.0.0',
    endpoints: {
      create: 'POST /api/webhook/article',
      batch: 'POST /api/webhook/article/batch',
      health: 'GET /api/webhook/article/health'
    },
    authentication: 'Bearer Token',
    note: '请配置 ARTICLE_API_KEY 环境变量'
  });
});

module.exports = router;