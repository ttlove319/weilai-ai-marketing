-- 未来网文章表结构
-- 如果您的网站已经有articles表，可以跳过此步骤
-- 如果没有，请执行此SQL创建表

CREATE TABLE IF NOT EXISTS articles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL COMMENT '文章标题',
  slug VARCHAR(255) NOT NULL COMMENT '文章别名（URL友好）',
  excerpt TEXT COMMENT '文章摘要',
  content LONGTEXT NOT NULL COMMENT '文章内容',
  category_id INT UNSIGNED DEFAULT 1 COMMENT '分类ID',
  author_name VARCHAR(100) DEFAULT 'AI助手' COMMENT '作者名称',
  status ENUM('draft', 'published', 'archived') DEFAULT 'published' COMMENT '文章状态',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  PRIMARY KEY (id),
  UNIQUE KEY uk_slug (slug),
  INDEX idx_title (title(100)),
  INDEX idx_status (status),
  INDEX idx_category (category_id),
  INDEX idx_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='文章表';

-- 如果您的表结构不同，请根据实际情况调整握手API中的SQL语句

-- 检查表是否创建成功
-- SELECT '文章表已就绪' as message, COUNT(*) as table_exists 
-- FROM information_schema.tables 
-- WHERE table_schema = DATABASE() AND table_name = 'articles';