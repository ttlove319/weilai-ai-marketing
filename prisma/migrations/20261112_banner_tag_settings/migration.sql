-- Add editable Banner tag settings without failing when this script is rerun.
SET @banner_tag_heading_sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE `banner` ADD COLUMN `tagHeading` VARCHAR(191) NULL',
    'SELECT 1'
  )
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'banner'
    AND COLUMN_NAME = 'tagHeading'
);
PREPARE banner_tag_heading_stmt FROM @banner_tag_heading_sql;
EXECUTE banner_tag_heading_stmt;
DEALLOCATE PREPARE banner_tag_heading_stmt;

SET @banner_tags_sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE `banner` ADD COLUMN `tags` JSON NULL',
    'SELECT 1'
  )
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'banner'
    AND COLUMN_NAME = 'tags'
);
PREPARE banner_tags_stmt FROM @banner_tags_sql;
EXECUTE banner_tags_stmt;
DEALLOCATE PREPARE banner_tags_stmt;

SET @banner_tag_link_sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE `banner` ADD COLUMN `tagLink` VARCHAR(191) NULL',
    'SELECT 1'
  )
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'banner'
    AND COLUMN_NAME = 'tagLink'
);
PREPARE banner_tag_link_stmt FROM @banner_tag_link_sql;
EXECUTE banner_tag_link_stmt;
DEALLOCATE PREPARE banner_tag_link_stmt;

-- Seed only rows whose tags are still empty, preserving administrator edits.
UPDATE `banner`
SET
  `tagHeading` = COALESCE(NULLIF(TRIM(`tagHeading`), ''), '本站主要探索'),
  `tags` = JSON_ARRAY('AI', '大模型', 'AI Coding', '具身智能', '智能体', 'Claude Code', 'Anthropic', 'GEO'),
  `tagLink` = NULL
WHERE `title` = '你好，未来！'
  AND COALESCE(JSON_LENGTH(`tags`), 0) = 0;

UPDATE `banner`
SET
  `tagHeading` = COALESCE(NULLIF(TRIM(`tagHeading`), ''), '我最擅长'),
  `tags` = JSON_ARRAY('ChatGPT', 'Codex', 'Grok Bot', 'Google AI Studio', 'Suno AI', '即梦', 'AI音乐', 'Trae等各AI编程工具'),
  `tagLink` = '/about/author'
WHERE `title` = '我是豆宝平'
  AND COALESCE(JSON_LENGTH(`tags`), 0) = 0;
