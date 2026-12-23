-- Runtime category redirects and lossless cross-category metadata. Safe to rerun.
CREATE TABLE IF NOT EXISTS `contentredirect` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `sourcePath` VARCHAR(500) NOT NULL,
  `targetPath` VARCHAR(500) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `contentredirect_sourcePath_key` (`sourcePath`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

SET @hot_external_id_sql = (SELECT IF(COUNT(*)=0,'ALTER TABLE `hotarticle` ADD COLUMN `externalId` VARCHAR(128) NULL','SELECT 1') FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='hotarticle' AND COLUMN_NAME='externalId');
PREPARE s FROM @hot_external_id_sql; EXECUTE s; DEALLOCATE PREPARE s;
SET @hot_external_id_idx_sql = (SELECT IF(COUNT(*)=0,'ALTER TABLE `hotarticle` ADD UNIQUE INDEX `hotarticle_externalId_key` (`externalId`)','SELECT 1') FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='hotarticle' AND INDEX_NAME='hotarticle_externalId_key');
PREPARE s FROM @hot_external_id_idx_sql; EXECUTE s; DEALLOCATE PREPARE s;
SET @hot_mini_sql = (SELECT IF(COUNT(*)=0,'ALTER TABLE `hotarticle` ADD COLUMN `miniProgramImage` TEXT NULL','SELECT 1') FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='hotarticle' AND COLUMN_NAME='miniProgramImage');
PREPARE s FROM @hot_mini_sql; EXECUTE s; DEALLOCATE PREPARE s;
SET @hot_redirect_sql = (SELECT IF(COUNT(*)=0,'ALTER TABLE `hotarticle` ADD COLUMN `redirectTo` VARCHAR(500) NULL','SELECT 1') FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='hotarticle' AND COLUMN_NAME='redirectTo');
PREPARE s FROM @hot_redirect_sql; EXECUTE s; DEALLOCATE PREPARE s;

SET @thought_external_id_sql = (SELECT IF(COUNT(*)=0,'ALTER TABLE `thought` ADD COLUMN `externalId` VARCHAR(128) NULL','SELECT 1') FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='thought' AND COLUMN_NAME='externalId');
PREPARE s FROM @thought_external_id_sql; EXECUTE s; DEALLOCATE PREPARE s;
SET @thought_external_id_idx_sql = (SELECT IF(COUNT(*)=0,'ALTER TABLE `thought` ADD UNIQUE INDEX `thought_externalId_key` (`externalId`)','SELECT 1') FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='thought' AND INDEX_NAME='thought_externalId_key');
PREPARE s FROM @thought_external_id_idx_sql; EXECUTE s; DEALLOCATE PREPARE s;
SET @thought_mini_sql = (SELECT IF(COUNT(*)=0,'ALTER TABLE `thought` ADD COLUMN `miniProgramImage` TEXT NULL','SELECT 1') FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='thought' AND COLUMN_NAME='miniProgramImage');
PREPARE s FROM @thought_mini_sql; EXECUTE s; DEALLOCATE PREPARE s;
SET @thought_redirect_sql = (SELECT IF(COUNT(*)=0,'ALTER TABLE `thought` ADD COLUMN `redirectTo` VARCHAR(500) NULL','SELECT 1') FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='thought' AND COLUMN_NAME='redirectTo');
PREPARE s FROM @thought_redirect_sql; EXECUTE s; DEALLOCATE PREPARE s;

SET @update_mini_sql = (SELECT IF(COUNT(*)=0,'ALTER TABLE `update` ADD COLUMN `miniProgramImage` TEXT NULL','SELECT 1') FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='update' AND COLUMN_NAME='miniProgramImage');
PREPARE s FROM @update_mini_sql; EXECUTE s; DEALLOCATE PREPARE s;
SET @update_redirect_sql = (SELECT IF(COUNT(*)=0,'ALTER TABLE `update` ADD COLUMN `redirectTo` VARCHAR(500) NULL','SELECT 1') FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='update' AND COLUMN_NAME='redirectTo');
PREPARE s FROM @update_redirect_sql; EXECUTE s; DEALLOCATE PREPARE s;
