-- Run once per site, not during application startup. Preserve admin edits.
START TRANSACTION;

INSERT INTO navigation (label, href, position, parentId, isSystem, `order`, createdAt, updatedAt)
SELECT '解决方案', '/gallery', 'main', NULL, FALSE,
       COALESCE(MIN(CASE WHEN href = '/contact' THEN `order` END) - 1,
                MAX(CASE WHEN position = 'main' AND parentId IS NULL THEN `order` END) + 1, 1),
       CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM navigation
HAVING COUNT(CASE WHEN href = '/gallery' THEN 1 END) = 0;

INSERT INTO navigation (label, href, position, parentId, isSystem, `order`, createdAt, updatedAt)
SELECT '联系合作', '/contact', 'main', NULL, FALSE,
       COALESCE(MAX(CASE WHEN position = 'main' AND parentId IS NULL THEN `order` END), 0) + 1,
       CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM navigation
HAVING COUNT(CASE WHEN href = '/contact' THEN 1 END) = 0;

COMMIT;
