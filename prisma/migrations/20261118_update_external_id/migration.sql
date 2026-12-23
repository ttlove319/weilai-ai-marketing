-- Add the nullable GrokBot idempotency key without failing when this script is rerun.
SET @update_external_id_column_sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE `update` ADD COLUMN `externalId` VARCHAR(128) NULL',
    'SELECT 1'
  )
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'update'
    AND COLUMN_NAME = 'externalId'
);
PREPARE update_external_id_column_stmt FROM @update_external_id_column_sql;
EXECUTE update_external_id_column_stmt;
DEALLOCATE PREPARE update_external_id_column_stmt;

SET @update_external_id_index_sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE `update` ADD UNIQUE INDEX `update_externalId_key` (`externalId`)',
    'SELECT 1'
  )
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'update'
    AND INDEX_NAME = 'update_externalId_key'
);
PREPARE update_external_id_index_stmt FROM @update_external_id_index_sql;
EXECUTE update_external_id_index_stmt;
DEALLOCATE PREPARE update_external_id_index_stmt;
