# 系统安全升级操作日志
日期: 2026-01-08
执行人: 资深软件安全架构师 (AI Assistant)

## 1. 安全漏洞分析 (Vulnerability Analysis)

在对系统进行全面审计后，发现了以下关键安全问题：

### 1.1 严重 (Critical)
- **无效的身份验证 (Broken Authentication)**:
  - 登录接口生成的 `auth_token` 为静态字符串 `"valid_token"`，攻击者可轻易伪造。
  - `middleware.ts` 仅检查 Cookie 是否存在，未验证内容有效性。
  - 管理员密码可能以明文形式存储在数据库中。
- **硬编码敏感信息 (Hardcoded Secrets)**:
  - 代码中存在硬编码的默认密码 (`admin123`)。
  - API 密钥 (`test_key`) 直接写在代码中。
- **服务端请求伪造 (SSRF)**:
  - 爬虫模块 (`crawler.ts`) 缺乏 URL 校验，允许攻击者通过控制爬虫访问内网资源。

### 1.2 高危 (High)
- **授权绕过 (Authorization Bypass)**:
  - `admin` 路由通过 POST Body 传递密码进行二次验证，绕过了标准的 Session 机制，且验证逻辑脆弱。
- **跨站脚本攻击 (XSS)**:
  - 管理后台直接接收 HTML 内容并保存，前端使用 `dangerouslySetInnerHTML` 渲染，缺乏输入清洗。
  - 缺乏全局安全响应头 (Security Headers)。
- **恶意文件上传**:
  - 文件上传接口未限制文件类型，存在上传 Web Shell 或恶意脚本的风险。
- **暴力破解风险**:
  - 登录接口无速率限制，易受暴力破解攻击。
- **敏感信息泄露**:
  - 测试脚本 (`test-doubao-*.js`) 包含硬编码的 API Key 和 Secret，且存在将密钥打印到控制台的逻辑。

### 1.3 中危 (Medium)
- **缺乏输入校验 (Missing Input Validation)**:
  - API 接口直接信任客户端输入的 JSON 数据，未进行类型和格式校验。
- **不安全的 Git 配置**:
  - `.gitignore` 允许 `.env` 提交（注释未明确排除），且未忽略敏感日志文件。

## 2. 修复实施 (Fix Implementation)

已针对上述问题执行了以下修复操作：

### 2.1 基础设施升级
- **依赖安装**:
  - `bcryptjs`: 用于密码哈希处理。
  - `jose`: 用于生成和验证 JWT (JSON Web Tokens)。
  - `zod`: 用于强类型输入校验。
  - `isomorphic-dompurify`: 用于 HTML 内容清洗 (Sanitization)。
  - `ip`: 用于 SSRF 防护中的 IP 地址校验。
- **环境配置**:
  - 在 `.env` 中生成了高强度的 `JWT_SECRET`。
  - 在 `.env` 中生成了 `VOICE_API_KEY`。

### 2.2 认证与授权重构
- **重写 `app/lib/auth.ts`**:
  - 实现了 `signToken` (HS256) 和 `verifyToken`。
  - 实现了 `hashPassword` (Bcrypt) 和 `verifyPassword`。
- **修复登录接口 (`app/api/auth/login/route.ts`)**:
  - 移除了静态 Token 生成逻辑。
  - 增加了密码自动迁移机制：用户登录时，如发现数据库中为明文密码，会自动升级为 Bcrypt 哈希存储。
  - 使用 `zod` 验证登录输入。
  - **新增速率限制**: 引入内存速率限制器，限制单 IP 每分钟最多尝试 5 次登录。
- **修复中间件 (`middleware.ts`)**:
  - 现在会解码并验证 JWT 的签名和有效期，无效 Token 将被重定向至登录页。

### 2.3 API 安全增强
- **Admin API (`app/api/admin/route.ts`)**:
  - 移除了 Body 中的明文密码验证，转为依赖统一的 JWT Cookie 认证。
  - 引入 `updateContentSchema` (Zod) 严格校验输入格式。
  - 引入 `sanitizeHtml` (DOMPurify) 对富文本内容进行清洗，防止 XSS。
- **Voice API (`app/api/voice/route.ts`)**:
  - 移除了硬编码的测试 Key。
  - 改为从环境变量 `VOICE_API_KEY` 读取验证密钥。
- **Upload API (`app/api/upload/route.ts`)**:
  - 新增文件扩展名校验白名单，仅允许 `.jpg`, `.png`, `.gif`, `.webp`, `.svg` 上传，防止脚本执行。
- **Crawler (`app/lib/crawler.ts`)**:
  - 引入 `validateUrl` (基于 `ip` 库)，在发起 `fetch` 请求前校验目标 URL，禁止访问内网 IP (SSRF 保护)。

### 2.5 架构优化与边缘兼容性 (Architecture & Edge Compatibility)
- **分离 Auth 与 JWT 逻辑**:
  - 创建 `app/lib/jwt.ts`: 专门处理 JWT 的签名与验证，仅使用 Edge 兼容的 `jose` 库。
  - 重构 `app/lib/auth.ts`: 仅保留依赖 Node.js (`bcryptjs`) 的密码哈希逻辑。
  - **解决 Middleware 警告**: `middleware.ts` 现在只导入 `jwt.ts`，彻底解决了在 Edge Runtime 中引入 Node.js 模块导致的 "Deprecation Warning" 和潜在运行时错误。
  - 此改动同时提升了 Middleware 的执行效率和稳定性。

### 2.6 漏洞修复补充 (Fix Supplement)
- **SSRF 防护落地**:
  - 发现 `app/lib/crawler.ts` 和 `app/lib/image-downloader.ts` 虽然导入了防护模块但未实际调用。
  - 已在所有网络请求 (`fetch`) 前强制插入 `validateUrl` 检查。
  - 编写并运行了测试脚本，确认能够拦截 localhost、127.0.0.1、内网 IP 及云元数据地址。

### 2.4 数据安全与合规
- **清理测试文件**: 删除了包含硬编码密钥的测试脚本。
- **Security Headers**: 配置了 `CSP` (Content-Security-Policy), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`。
- **Git 安全**: 更新 `.gitignore` 强制忽略 `.env`, `logs`, 及上传的临时文件。
- **安全策略**: 创建了 `SECURITY.md`，明确了漏洞报告流程。
- **自动化工具**: 创建了 `scripts/security-check.sh`，用于自动化执行权限检查、密钥扫描和 Lint。

## 3. 验证与后续建议 (Verification & Recommendations)

### 验证步骤
1. **SSRF 测试**: 尝试让爬虫抓取 `http://127.0.0.1` 或 `http://localhost`，应抛出 "Unsafe URL blocked" 错误。
2. **登录测试**: 使用原密码登录，检查数据库 `Settings` 表中的 `adminPassword` 是否已变更为 `$2...` 开头的哈希值。
3. **CSP 测试**: 在页面注入内联脚本 `<script>alert(1)</script>`，应被 CSP 拦截。
4. **自动化检查**: 运行 `./scripts/security-check.sh` 确保项目无明显配置错误。

### 后续建议
- 定期轮换 `JWT_SECRET` 和 `VOICE_API_KEY`。
- 将 `scripts/security-check.sh` 集成到 CI/CD 流程中。
- 监控日志中的登录失败尝试。
