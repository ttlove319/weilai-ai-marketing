ALTER TABLE `settings`
  ADD COLUMN `podcastResourceId` VARCHAR(191) NULL DEFAULT 'volc.service_type.10050',
  ADD COLUMN `podcastAppKey` VARCHAR(191) NULL,
  ADD COLUMN `podcastWsUrl` VARCHAR(500) NULL DEFAULT 'wss://openspeech.bytedance.com/api/v3/sami/podcasttts';
