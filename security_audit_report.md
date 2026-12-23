# MySQL 数据库全面安全审计与数据完整性检查报告

## 1. 安全审计发现 (Security Audit Findings)

### 1.1 账户权限与连接安全
- **权限设置**: 项目使用 `prisma` 与 `mysql2` 进行连接。目前的连接字符串 (`DATABASE_URL`) 未显式强制 SSL/TLS 加密。
  - **风险**: 数据库传输过程中的数据可能被拦截。
  - **建议**: 在 `.env` 的 `DATABASE_URL` 中添加 `?sslaccept=strict` 参数（需数据库服务器支持）。
- **角色管理**: 系统通过 `adminuser` 和 `appuser` 表实现了应用层面的角色分离，并拥有 `adminrole` 和 `adminpermission` 表进行细粒度控制。

### 1.2 SQL 注入防护
- **主要防护**: 项目主要使用 `Prisma ORM`，其生成的查询自动参数化，有效防止了 SQL 注入。
- **潜在风险**:
  - 脚本 `scripts/dump_db.js` 使用 `mysql2` 并手动拼接 SQL (`connection.escape(val)`)。虽然使用了转义函数，但这属于手动防御，存在人为疏忽风险。
  - `app/lib/crawler.ts` 和 `scripts/updateTaskConfig.js` 中使用了 `prisma.$executeRawUnsafe`。经过审查，这些调用主要使用了参数化查询（`?` 占位符）或受控的输入，目前看来是安全的，但需严格代码审查。

### 1.3 敏感数据加密
- **密码存储**: `adminuser` 和 `appuser` 的密码均使用 `bcryptjs` 进行哈希存储 (`app/lib/auth.ts`)，符合安全标准。
- **配置加密**:
  - `Settings` 表中的 `podcastAppId`, `podcastSecretKey` 等字段在存储前使用了 `AES-256-CBC` 加密 (`app/lib/settings.ts` 中的 `getSecureVal`)。
  - **高危风险**: `doubaoApiKey` 和 `doubaoApiSecret` 在 `updateSettings` 函数中使用了 `getSafeVal`，该函数仅做掩码处理（防止前端回传 `****` 覆盖原值），**并未进行加密存储**。这意味着这些 API Key 可能以明文形式存储在数据库中。

### 1.4 备份与日志
- **备份策略**: 存在 `scripts/backup_and_push_db.ps1` 和 `scripts/dump_db.js`，支持全量逻辑备份并推送到 Git 仓库。
- **日志配置**:
  - 数据库层面日志未直接暴露，但应用层实现了 `systemlog` 表，记录了关键操作（如 `SHARE_VISIT`）。
  - Nginx 配置了错误日志 `/www/wwwlogs/YOUR_DOMAIN.error.log`。

## 2. 数据完整性检查 (Data Integrity Check)

### 2.1 Schema 结构分析
- **外键约束**: `prisma/schema.prisma` 定义了完整的 `Relation`，保证了引用完整性。
- **级联删除风险**:
  - `message`, `userpointrecord`, `userhistory`, `userfavorite`, `usernotification`, `userpost` 等表均配置了 `onDelete: Cascade`。
  - **警告**: 删除一个 `appuser` 会立即物理删除该用户的所有关联数据。虽然保证了无孤儿数据，但在误操作情况下会导致大量数据丢失且难以恢复。建议考虑“软删除”策略（添加 `deletedAt` 字段）。

### 2.2 事务处理
- **事务使用**:
  - 用户注册 (`app/api/app/auth/register/route.ts`) 使用了 `prisma.$transaction` 确保用户创建和积分记录的一致性。
  - 积分分享 (`app/api/app/points/track-share/route.ts`) 同样使用了事务。
  - **结论**: 关键业务逻辑的事务处理实现正确。

### 2.3 高风险操作
- 未发现无 `WHERE` 条件的 `deleteMany` 或 `updateMany` 调用。
- 数据清理操作（如 `app/api/admin/system/restore-initial-dataset/route.ts`）受到权限控制保护。

## 3. 修复建议与优化方案

### 3.1 紧急修复 (Critical Fixes)
1.  **加密存储 Doubao API Key**:
    - 修改 `app/lib/settings.ts` 中的 `updateSettings` 函数，将 `doubaoApiKey`, `doubaoApiSecret`, `volcanoAccessKeyId`, `volcanoSecretAccessKey` 改为使用 `getSecureVal` 进行加密存储。
    - 修改 `getSettings` 函数，确保读取时对应解密。

### 3.2 配置优化 (Configuration Optimization)
1.  **强制 SSL**:
    - 更新 `.env` 文件：`DATABASE_URL="mysql://USER:PASS@HOST:3306/DB?sslaccept=strict"`

### 3.3 架构优化 (Architectural Improvements)
1.  **软删除 (Soft Delete)**:
    - 为 `appuser` 和 `hotarticle` 等核心表添加 `deletedAt` 字段。
    - 将 `onDelete: Cascade` 改为应用层逻辑处理，或保留级联但在应用层仅执行软删除更新。
2.  **定期备份验证**:
    - 建议在 CI/CD 流水线中增加自动恢复测试，验证 `dump.sql` 的可用性。

### 3.4 优化后的 Schema 建议 (部分)
```prisma
model appuser {
  // ... 现有字段
  deletedAt     DateTime? // 新增软删除字段
  
  // 索引优化
  @@index([username])
  @@index([email])
  @@index([deletedAt]) // 用于查询未删除用户
}
```

---

## 4. 修复日志 (Fix Log) - 2026-01-22

### ✅ 已修复 (Resolved)

1.  **敏感配置加密 (Sensitive Data Encryption)**
    - **文件**: `app/lib/settings.ts`
    - **改动**: 
        - 更新了 `updateSettings`，对 `deepseekApiKey`, `csCozeApiKey`, `volcanoAccessKeyId`, `volcanoSecretAccessKey` 等关键字段强制使用 `getSecureVal` 进行 AES-256 加密存储。
        - 修复了 `getSettings`，确保在读取 `volcanoEngine` 和 `deepseek` 配置时正确解密。
    - **API 适配**:
        - 修复了 `app/api/chat/route.ts`，不再直接查询数据库，而是调用 `getSettings(false)` 以获取解密后的配置。同时修复了 TypeScript 类型错误。
        - 修复了 `app/api/settings/test-coze/route.ts`，使用 `getSettings(false)` 替代直接 DB 查询，解决了连接测试失败的问题。

2.  **SQL 注入风险审查 (SQL Injection Review)**
    - **文件**: `scripts/dump_db.js`
    - **结论**: 确认使用了 `mysql2` 的 `escape()` 函数对值进行转义，风险可控。
    - **文件**: `app/lib/crawler.ts`
    - **结论**: 确认 `executeRawUnsafe` 使用了参数化查询 (`?` 占位符)，无注入风险。

3.  **软删除 (Soft Delete)**
    - **状态**: 已实施
    - **改动**: 
        - `prisma/schema.prisma`: 为 `appuser` 和 `hotarticle` 表添加了 `deletedAt` 字段，并创建了相应索引。
        - 数据库同步: 执行了 `prisma db push`，验证了字段已存在于 `ai_weilai_wang` 数据库中。
    - **后续**: 应用层逻辑需逐步适配软删除（如查询时过滤 `deletedAt` 不为空的记录）。

### ⏸️ 待处理 / 建议 (Pending / Recommendations)

1.  **SSL 连接**: 
    - 视生产环境数据库配置而定。开发环境 `.env` 未强制开启 SSL (`sslaccept=strict`) 以确保本地连接畅通。生产环境部署时请务必配置。
