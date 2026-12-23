SET @column_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'settings' AND COLUMN_NAME = 'csProactiveWelcomeConfig'
);
SET @statement = IF(@column_exists = 0,
  'ALTER TABLE `settings` ADD COLUMN `csProactiveWelcomeConfig` LONGTEXT NULL',
  'SELECT 1'
);
PREPARE proactive_welcome_migration FROM @statement;
EXECUTE proactive_welcome_migration;
DEALLOCATE PREPARE proactive_welcome_migration;
