ALTER TABLE `appuser` ADD COLUMN `roleId` INTEGER NULL;
CREATE INDEX `AppUser_roleId_idx` ON `appuser`(`roleId`);
ALTER TABLE `appuser` ADD CONSTRAINT `AppUser_roleId_fkey`
  FOREIGN KEY (`roleId`) REFERENCES `adminrole`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
