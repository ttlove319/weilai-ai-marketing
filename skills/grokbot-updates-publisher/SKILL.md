---
name: grokbot-updates-publisher
description: 为“未来已来”网站策划并幂等发布每日官网软文、站内新闻和日常动态到站内动态栏目。
---

# GrokBot 站内动态发布

每日官网软文、站内新闻和日常动态必须发布到 `POST /api/integrations/grokbot/updates`，公开地址为 `/updates/{id}`。

“解决方案”（`/gallery`）只保留给真正的解决方案或服务案例，不要再把日常软文发布到 `gallery-stories`。历史内容不要迁移或下架。

只有用户明确要求发布或更新网站时才能调用接口。用户只要求草稿、预览或修改时，不得发布。

## 发布要求

- 为每篇内容生成稳定且唯一的 `externalId`；更新同一篇内容必须复用原值。
- 正文 `body` 支持 Markdown 或 HTML，不设 1600 字上限。
- `content` 是简明摘要，完整正文写入 `body`。
- 不要默认置顶；只有用户明确要求时才传 `isSticky: true`。
- `type` 默认使用 `blue`，只有明确需要 FEATURE 时使用 `purple`。
- 封面可选。提供配图时使用适合 PC 的 16:9 横版图即可，不必同时提供小程序 9:16 图片。
- 不得在日志、正文、图片、文档或回复中泄露密钥及完整 Base64 数据。

## 调用流程

1. 阅读 `docs/grokbot-updates-api.md`，准备标题、摘要、正文、标签和可选封面。
2. 使用 `Authorization: Bearer <GROKBOT_API_KEY>` 调用 `POST /api/integrations/grokbot/updates`。
3. 暂时性网络错误最多重试 2 次，并始终复用同一 `externalId`。
4. 检查响应中的 `operation`、`id`、`externalId` 和 `url`。
5. 成功后向用户报告是新增还是更新、文章标题，以及完整网址 `https://www.weilai.wang/updates/{id}`。

## 载荷示例

```json
{
  "externalId": "grok-update-稳定唯一标识",
  "title": "标题",
  "content": "摘要",
  "body": "完整正文，无1600字限制",
  "tags": ["标签一", "标签二"],
  "type": "blue",
  "isSticky": false
}
```
