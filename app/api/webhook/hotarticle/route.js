import { NextResponse } from 'next/server'
import mysql from 'mysql2/promise'

// API密钥验证
function verifyApiKey(authHeader) {
  const apiKey = process.env.ARTICLE_API_KEY
  if (!apiKey) {
    return { valid: false, error: '服务器未配置ARTICLE_API_KEY环境变量' }
  }

  const token = authHeader?.startsWith('Bearer ') 
    ? authHeader.substring(7) 
    : authHeader

  return { 
    valid: token === apiKey, 
    error: token === apiKey ? null : '无效的API密钥' 
  }
}

// 生成URL友好的slug
function generateSlug(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 100)
}

// 生成文章摘要
function generateExcerpt(content, length = 200) {
  const plainText = content
    .replace(/[#*`\[\]]/g, '')
    .replace(/\n+/g, ' ')
    .trim()

  if (plainText.length <= length) {
    return plainText
  }
  return plainText.substring(0, length) + '...'
}

// 数据库连接池
let pool
function getDbPool() {
  if (!pool) {
    const dbUrl = process.env.DATABASE_URL
    const url = new URL(dbUrl.replace('mysql://', 'http://'))
    pool = mysql.createPool({
      host: url.hostname,
      port: url.port || 3306,
      user: url.username,
      password: url.password,
      database: url.pathname.substring(1),
      waitForConnections: true,
      connectionLimit: 10,
      charset: 'utf8mb4',
    })
  }
  return pool
}

// 生成唯一的hash值（用于去重）
function generateHash(title, content) {
  const str = title + content
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  return Math.abs(hash).toString(36)
}

// 检查文章是否已存在（通过hash）
async function checkDuplicate(hash) {
  try {
    const pool = getDbPool()
    const [rows] = await pool.execute(
      'SELECT id FROM hotarticle WHERE hash = ? LIMIT 1',
      [hash]
    )
    return rows.length > 0
  } catch (error) {
    return false
  }
}

// POST请求处理 - 发布热点文章
export async function POST(request) {
  try {
    // 1. 验证API密钥
    const authHeader = request.headers.get('authorization')
    const { valid, error } = verifyApiKey(authHeader)
    if (!valid) {
      return NextResponse.json(
        { error: '认证失败', message: error },
        { status: 401 }
      )
    }
    
    // 2. 解析请求体
    const article = await request.json()
    
    // 3. 验证必要字段
    if (!article.title || !article.content) {
      return NextResponse.json(
        { error: '缺少必要字段', required: ['title', 'content'] },
        { status: 400 }
      )
    }
    
    // 4. 生成数据和检查重复
    const slug = generateSlug(article.title)
    const hash = generateHash(article.title, article.content)
    const isDuplicate = await checkDuplicate(hash)
    
    if (isDuplicate) {
      return NextResponse.json(
        { success: false, error: '文章已存在' },
        { status: 409 }
      )
    }
    
    // 5. 准备插入数据
    const now = new Date()
    const pool = getDbPool()
    
    const [result] = await pool.execute(
      `INSERT INTO hotarticle (
        title, slug, source, sourceUrl, summary, content, 
        coverImage, author, tags, publishedAt, status, hash, 
        category, createdAt, updatedAt, taskId, isSticky
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        article.title,
        slug,
        article.source || 'AI助手',
        article.sourceUrl || '',
        article.summary || generateExcerpt(article.content),
        article.content,
        article.coverImage || '',
        article.author || 'AI助手',
        article.tags ? (Array.isArray(article.tags) ? article.tags.join(',') : article.tags) : 'AI,科技',
        article.publishedAt || now,
        article.status || 'published',
        hash,
        article.category || 'AI新闻',
        now,
        now,
        article.taskId || null,
        article.isSticky || false
      ]
    )
    
    // 6. 返回成功响应
    return NextResponse.json({
      success: true,
      message: '热点文章发布成功',
      data: {
        id: result.insertId,
        title: article.title,
        slug: slug,
        url: `https://www.weilai.wang/hot/${slug}`,
        hash: hash
      }
    })
    
  } catch (error) {
    console.error('热点文章发布错误:', error)
    return NextResponse.json(
      { 
        success: false,
        error: '发布失败', 
        message: error.message
      },
      { status: 500 }
    )
  }
}

// GET请求处理 - 健康检查
export async function GET() {
  try {
    // 检查数据库连接
    const pool = getDbPool()
    await pool.execute('SELECT 1')
    
    return NextResponse.json({
      status: 'healthy',
      service: 'hotarticle-webhook',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      endpoint: '/api/webhook/hotarticle',
      supportedMethods: ['GET', 'POST']
    })
    
  } catch (error) {
    console.error('健康检查失败:', error)
    return NextResponse.json(
      { status: 'unhealthy', error: error.message },
      { status: 503 }
    )
  }
}
