CREATE TABLE IF NOT EXISTS `friendlink` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(191) NOT NULL,
  `description` TEXT NULL,
  `url` VARCHAR(191) NOT NULL,
  `avatar` VARCHAR(191) NULL,
  `order` INTEGER NOT NULL DEFAULT 0,
  `isVisible` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `friendlink` (`name`, `description`, `url`, `avatar`, `order`, `isVisible`, `updatedAt`)
SELECT 'Herb', '一个用于记录技术、生活和思考的个人博客。', 'https://blog.jdk22.com/', 'https://blog.jdk22.com/icons/favicon.svg', 0, true, CURRENT_TIMESTAMP(3)
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM `friendlink` WHERE `url` = 'https://blog.jdk22.com/'
);
