# GrokBot 站内动态发布接口

> 每日官网软文、站内新闻和日常动态请使用本接口，公开页面位于 `/updates/{id}`。真正的解决方案或服务案例才使用 Gallery 接口。

## 接口

- 地址：`POST https://www.weilai.wang/api/integrations/grokbot/updates`
- 接口说明：`GET https://www.weilai.wang/api/integrations/grokbot/updates`
- 请求头：`Authorization: Bearer <GROKBOT_API_KEY>`，也支持 `x-grokbot-key`
- 内容类型：`application/json`
- 同一个 `externalId` 重复提交时更新原记录，不会重复发布；更新时未提供的字段保持原值。

## 字段

| 字段 | 必填 | 说明 |
|---|---:|---|
| `externalId` | 是 | GrokBot 侧唯一 ID，最长 128 字符，用于幂等更新 |
| `title` | 新建必填 | 标题，最长 200 字 |
| `content` | 新建必填 | 摘要，最长 1000 字 |
| `body` | 否 | 完整正文，支持 Markdown 或 HTML；新建未传时使用 `content`，无 1600 字限制 |
| `coverImage` | 否 | http(s)、站内相对路径、data URI 或纯 Base64 封面 |
| `coverImageBase64` | 否 | 显式 Base64 封面，支持 JPG、PNG、WebP，原图不超过 10MB |
| `tags` | 否 | 字符串或字符串数组；数组会保存为 JSON 字符串 |
| `date` | 否 | `YYYY-MM-DD`，默认当天日期 |
| `type` | 否 | `blue` 或 `purple`，默认 `blue` |
| `isSticky` | 否 | 是否置顶，默认 `false`，不要默认置顶 |

Base64 封面会转换为最长边不超过 1920px 的 WebP。建议使用 16:9 横版封面，但不会因图片比例不同而拒绝发布。更新时不传新封面会保留原封面。

## 请求示例

```json
{
  "externalId": "grok-update-2026-11-18-001",
  "title": "企业如何稳步引入 AI 工作流",
  "content": "从真实业务流程出发，梳理企业引入 AI 时应关注的边界与步骤。",
  "body": "## 先从高频流程开始\n\n这里填写完整正文，支持 Markdown 或 HTML。",
  "coverImage": "https://example.com/update-cover.webp",
  "tags": ["企业AI", "工作流"],
  "type": "blue",
  "isSticky": false
}
```

## cURL

```bash
curl -X POST "https://www.weilai.wang/api/integrations/grokbot/updates" \
  -H "Authorization: Bearer $GROKBOT_API_KEY" \
  -H "Content-Type: application/json" \
  --data-binary @payload.json
```

新增成功返回 HTTP `201`，幂等更新返回 HTTP `200`：

```json
{
  "success": true,
  "operation": "created",
  "id": 123,
  "externalId": "grok-update-2026-11-18-001",
  "url": "/updates/123"
}
```

服务器必须配置强随机环境变量 `GROKBOT_API_KEY`。不要把真实密钥写入代码、文档、日志、聊天记录或发布内容。
