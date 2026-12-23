# GrokBot 图文动态发布接口

> 本接口仅用于真正的解决方案或服务案例。每日官网软文、站内新闻和日常动态请改用 `POST /api/integrations/grokbot/updates`。历史已发布内容无需迁移或下架。

## 接口

- 地址：`POST https://www.weilai.wang/api/integrations/grokbot/gallery-stories`
- 请求头：`Authorization: Bearer <GROKBOT_API_KEY>`
- 内容类型：`application/json`
- 同一个 `externalId` 重复提交时更新原记录，不会重复发布。

## 请求示例

```json
{
  "externalId": "grok-2026-10-31-001",
  "title": "AI驱动业务流程升级",
  "description": "围绕企业真实业务问题，说明解决思路和可感知价值。",
  "content": "这里填写图文动态的详细正文，支持普通文本和Markdown标记。",
  "altText": "企业AI业务流程升级示意图",
  "highlights": ["业务梳理", "流程自动化", "数据联动", "持续迭代"],
  "image": "https://example.com/cover.webp",
  "miniProgramImage": "https://example.com/cover-vertical.webp",
  "isVisible": true,
  "isPinned": false
}
```

两张图片均可通过 Base64 提交：PC 主图使用 `imageBase64`，小程序竖图使用 `miniProgramImageBase64`。支持 JPG、PNG、WebP，服务器会转换为最长边不超过 1920px 的 WebP。PC 图必须为 16:9，小程序图必须为 9:16，两张图分别使用 ChatGPT 生图并按目标版式构图，不得把同一张图直接拉伸。

## 字段

| 字段 | 必填 | 说明 |
|---|---:|---|
| `externalId` | 是 | GrokBot 侧唯一 ID，最长 128 字符，用于幂等更新 |
| `title` | 是 | 标题，最长 100 字 |
| `description` | 是 | 摘要，最长 1000 字 |
| `image` / `imageBase64` | 是 | PC 端 16:9 横版图 URL 或 Base64 图片 |
| `content` | 否 | 详细正文，最长 1600 字 |
| `altText` | 否 | 图片说明，最长 200 字 |
| `highlights` | 否 | 字符串数组，最多保留 8 项 |
| `miniProgramImage` / `miniProgramImageBase64` | 是 | 小程序端 9:16 竖版图 URL 或 Base64 图片 |
| `order` | 否 | 排序值 |
| `isVisible` | 否 | 是否公开，默认 `true` |
| `isPinned` | 否 | 是否进入首页“服务与案例”轮播，默认 `true` |

## cURL

```bash
curl -X POST "https://www.weilai.wang/api/integrations/grokbot/gallery-stories" \
  -H "Authorization: Bearer $GROKBOT_API_KEY" \
  -H "Content-Type: application/json" \
  --data-binary @payload.json
```

成功新增返回 HTTP `201`，更新返回 HTTP `200`。响应中的 `url` 是网站详情页地址。

服务器部署时必须设置强随机环境变量 `GROKBOT_API_KEY`，不要把真实密钥写入代码、文档或聊天记录。
