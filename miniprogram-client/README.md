# 未来网微信小程序

## 运行方式

1. 使用微信开发者工具导入本目录。
2. 在 `project.config.json` 中填写正式小程序 AppID。
3. 生产接口默认使用 `https://www.weilai.wang`。
4. 本机联调时，可在 `config/index.js` 中临时切换为 `development`。

## 发布前检查

- 微信公众平台已配置 `https://www.weilai.wang` 为 request、uploadFile 和 downloadFile 合法域名。
- 正式 AppID 已替换 `touristappid`。
- 登录、文章列表、文章详情、收藏、上传、AI 对话与音频播放均完成真机检查。
- 服务端已执行 Podcast V3 数据库迁移并重新生成 Prisma Client。
- 后台“豆包语音播客配置”的 V3 接口状态测试显示连接成功。
- Podcast Resource ID 使用 `volc.service_type.10050`，不要填写普通 TTS Cluster。

## 目录约定

- `config/`：环境及请求配置。
- `api/`：业务接口定义。
- `utils/request.js`：统一请求、鉴权、错误处理与上传。
- `utils/url.js`：接口和媒体资源地址解析。
