# 未来已来-AI智能营销网站管理系统

![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-weilai.wang-2563EB)](https://www.weilai.wang)
[![YouTube](https://img.shields.io/badge/YouTube-介绍视频-FF0000?logo=youtube&logoColor=white)](https://youtu.be/o3y6qIhWhLw)

> 一套面向企业 AI 落地、智能客服与官网获客转化的开源网站管理系统（AI CMS）：前台内容门户 + AI 智能客服与知识库 + 可视化管理后台 + 微信小程序 / 移动端客户端 + Android 管理端图文发布接口。

- **演示地址**：[https://www.weilai.wang](https://www.weilai.wang)（生产环境在线演示）
- **视频介绍**：[YouTube 在线观看](https://youtu.be/o3y6qIhWhLw)（时长 3 分 06 秒，1080p 60fps）
- **技术栈**：Next.js 16（App Router，standalone 输出）、React 19、TypeScript、Prisma 6 + MySQL、Tailwind CSS、TipTap 富文本编辑器
- **配套客户端**：微信小程序（企业版 / 个人版）、移动端 H5 客户端、Android 配套 App（安装包不随源码发布）

### 核心亮点

- **开箱即用的企业官网 + SEO/GEO 门户**：支持文章/热点/动态/图库/外链多栏目、中英文切换、深浅主题、动态 Sitemap 与结构化数据。
- **内置 AI 智能客服与知识库**：接入主流大模型 API，支持多轮对话、知识库问答、线索询盘承接与自动汇总。
- **全端内容运营**：Web 可视化后台 + 微信小程序 + H5 移动端 + Android 管理端一键 AI 创作、配图与语音播客生成。

<details>
<summary>English Overview (Open-Source AI Enterprise Website &amp; CMS)</summary>

**Weilai AI Marketing** is an open-source, full-stack enterprise website and AI CMS built with **Next.js 16 (App Router), React 19, TypeScript, Prisma 6, MySQL, and Tailwind CSS**.

- **Live Demo**: https://www.weilai.wang
- **Intro Video**: https://youtu.be/o3y6qIhWhLw
- **Key Features**: SEO/GEO-ready content portal, built-in AI customer service chatbot &amp; knowledge base, visual admin dashboard, WeChat Mini Program &amp; mobile H5 client, and REST APIs for Android mobile publishing with AI copywriting, image generation, and audio podcast synthesis.
- **License**: MIT

</details>

[![视频介绍封面](docs/images/video-cover.jpg)](https://youtu.be/o3y6qIhWhLw)

---

## 目录

- [视频介绍](#视频介绍)
- [界面截图](#界面截图)
- [功能介绍](#功能介绍)
- [目录结构](#目录结构)
- [环境要求](#环境要求)
- [安装与运行](#安装与运行)
- [环境变量说明](#环境变量说明)
- [部署建议](#部署建议)
- [安全说明](#安全说明)
- [技术支持与协助安装](#技术支持与协助安装)
- [开源协议](#开源协议)

---

## 视频介绍

视频介绍：《未来已来 AI 智能官网》（时长约 3 分 06 秒，1920×1080，60fps）。

视频文件约 738 MB，超过 GitHub 单文件 100 MB 的限制，因此不直接放在代码仓库中。点击上方封面或打开 [YouTube 在线播放](https://youtu.be/o3y6qIhWhLw) 即可在线观看。如需下载，可在 [v1.0.0 发布页](https://github.com/ttlove319/weilai-ai-marketing/releases/tag/v1.0.0) 下载 [介绍视频](https://github.com/ttlove319/weilai-ai-marketing/releases/download/v1.0.0/weilai-ai-marketing-intro.mp4)。

---

## 界面截图

### 首页（桌面端）

![首页桌面端](docs/images/home-desktop.png)

### 首页（桌面端长图）

![首页桌面端长图](docs/images/home-desktop-full.png)

### 首页（移动端）

![首页移动端](docs/images/home-mobile.png)

### 解决方案

![解决方案页](docs/images/gallery.png)

### 行业热点

![行业热点页](docs/images/hot.png)

### 站内动态

![站内动态页](docs/images/updates.png)

### 友情链接

![友情链接页](docs/images/links.png)

### 后台登录

![后台登录页](docs/images/admin-login.png)

---

## 功能介绍

以下功能均来自当前源码中的页面、接口与数据模型，可在演示站 [https://www.weilai.wang](https://www.weilai.wang) 查看实际效果。

### 1. 前台网站门户

- **首页**：首屏 Banner 轮播、服务与案例展示、最新洞察文章列表、推荐动态、热门标签、AI 客服悬浮入口；支持桌面端左侧导航栏与移动端底部导航。
- **内容栏目**：
  - 行业热点（/hot）：AI 行业资讯列表与详情页；
  - 站内动态（/updates）：产品更新、实践总结等内容，支持置顶与封面；
  - 解决方案 / 图文动态（/gallery）：服务与案例图文，支持 PC 横版图与小程序竖版图；
  - 畅想未来（/thoughts）：观点与思考类文章；
  - 用户文章（posts）：会员发布的文章；
  - 主题标签（/tags）：按标签聚合浏览内容。
- **单页**：关于平台、关于作者、联系我等单页内容，可在后台编辑。
- **友情链接**（/links）：合作伙伴与相关站点展示。
- **英文介绍页**（/en）。
- **在线工具**：AI 智能修图（/tools/ai-image-editor）。
- **编辑与引用政策**（/editorial-policy）等说明页面。
- **搜索**：站内搜索文章、观点与案例。
- **明暗主题切换**、响应式布局（桌面 / 平板 / 手机）。
- **手势交互（HandFlow）**：基于摄像头手势的交互组件，可在后台开关。

### 2. AI 智能客服

- **站内 AI 客服对话**：前台悬浮客服入口，支持流式回复；移动端客服页（/cs/m）与客服链接入口（/cs/g）。
- **多模型接入**：客服与内容生成可使用豆包 / 火山方舟（Ark）、DeepSeek、Coze（扣子）等，密钥在后台「系统接口设置」中配置。
- **知识库**：客服知识库及修改历史，用于让回复贴合网站内容与业务资料。
- **客服会话管理**：后台查看会话列表、消息记录、人工回复、已读 / 未读状态、清空与清理会话。
- **转人工与通知**：访客请求人工时，可通过飞书卡片消息通知管理员；支持微信公众号消息回调接入。
- **语音能力**：豆包流式语音识别（ASR）、语音合成（TTS）、实时语音对话，以及 AI 播客生成与播放。
- **主动欢迎**：访客进入时可主动弹出欢迎语 / 欢迎语音，支持欢迎文案生成与背景音乐配置。
- **动态头像与关键词唤醒**：AI 交互大脑中可配置动态头像、关键词唤醒动作与 Prompt 模板库。

### 3. 内容管理与 AI 创作（后台）

- **控制台**：后台首页概览。
- **批量创作**：批量生成内容。
- **内容管理**：文章的新增、编辑、分类调整、软删除等。
- **动态管理 / 图文动态 / 用户文章 / 热点管理 / 畅想管理**：分别管理各栏目内容，热点支持批量处理。
- **富文本编辑器**：基于 TipTap，支持图片、链接、对齐、下划线等。
- **素材库**：上传与管理图片、视频等媒体文件（上传文件保存在站点目录之外的持久目录，重新构建不会丢失）。
- **Banner 管理**、**导航管理**、**友情链接管理**、**单页管理**。
- **采集管理**：配置采集任务、预览采集规则、自动选取内容、执行采集并统计结果，用于聚合行业资讯。

### 4. 会员与权限

- **用户管理**：前台会员 / App 用户管理，支持积分调整。
- **角色管理** 与 **权限定义**：基于 RBAC 的后台角色与权限编码管理。
- **登录安全**：管理员登录、密码修改、密码 bcrypt 哈希存储、JWT 会话。

### 5. SEO / GEO 与数据统计

- **SEO 设置**：站点名称、描述、关键词、OG 图片等。
- **自动生成** sitemap.xml、robots.txt、RSS（/feed.xml）以及面向大模型的 llms.txt。
- **搜索引擎推送**：百度推送、IndexNow 等 URL 提交。
- **访客统计**：访客来源、热门页面、搜索关键词、地区分布与最近访客记录。

### 6. 系统工具与升级

- **系统工具**：缓存清理、服务重载 / 重启、恢复初始数据等。
- **系统升级**：升级、升级状态与升级历史。
- **Web 安装向导**（/install）：首次部署时在浏览器中完成数据库配置、站点设置与管理员创建。

### 7. 开放接口与多端客户端

- **内容发布接口**：/api/integrations/grokbot/updates 与 gallery-stories，使用 Bearer 密钥鉴权，便于自动化发布内容（见 docs/ 目录说明）。
- **文章 Webhook 示例**：weilai-webhook 目录提供接收外部发布文章的接口示例。
- **微信小程序**：miniprogram-client（企业版）、miniprogram-personal-lite（个人版）。
- **移动端客户端**：mobile-client（H5 / 小程序形态），包含文章、AI 对话、个人中心、视频解析与视频转文字等页面。
- **Android 管理端（发布图文与移动运营）**：通过 `/api/app/admin/*`、`/api/app/ai/complete`、`/api/app/library/*` 与 `/api/app/customer-service/*` 为 Android 配套管理端提供完整的移动端内容发布与运营能力（配套 App 安装包与原生工程不随本仓库发布）：
  - **多栏目图文发布**：支持发布、编辑与删除 **图文动态（首页 / 解决方案画廊）**、**站内动态**、**行业热点** 与 **畅想未来**，支持选择发布渠道与发布完整度校验。
  - **AI 一键创作与多风格文案**：输入主题即可一键生成标题、摘要与核心要点；支持按 **微信朋友圈**、**小红书文案**、**营销软文** 等风格生成正文，并支持 AI 润色与改写。
  - **多端配图（AI 配图 / 相册上传）**：支持为 PC 端配图、小程序端配图及正文插图调用 AI 生成或从手机相册上传（服务端自动压缩转 WebP，单图 10 MB 以内）。
  - **音频播客一键生成**：图文发布后可直接触发或重新生成对应的 AI 音频播客。
  - **本机草稿、资料库与移动客服**：支持本机保存草稿与配图、查看/管理图片与文件资料库，以及在移动端查看并人工回复官网客服会话；所有发布与管理接口均做管理员权限校验。
- **App 基础接口**：`/api/app` 同时提供登录、注册、微信登录、会员积分、收藏/浏览记录与版本检查等移动端接口。

---

## 目录结构

~~~text
.
├── app/                      # Next.js 页面与 API 路由
│   ├── admin/                # 管理后台（登录、控制台、各管理模块）
│   ├── api/                  # 后端接口（内容、客服、语音、会员、安装、统计等）
│   ├── cs/                   # 客服页面与客服链接入口
│   ├── gallery/ hot/ updates/ thoughts/ tags/ links/ about/ contact/ ...
│   └── install/              # Web 安装向导
├── components/               # 通用组件（如 HandFlow 手势交互）
├── lib/                      # 服务端公共库（AI 服务、知识库、微信、飞书、语音等）
├── prisma/                   # Prisma 数据模型、迁移与种子数据（MySQL）
├── data/                     # 解决方案图文数据（product-gallery.json）
├── public/                   # 静态资源
├── scripts/                  # 运维、数据与测试脚本
├── docs/                     # 接口文档与截图（docs/images）
├── skills/                   # 内容发布辅助说明
├── miniprogram-client/       # 微信小程序（企业版）
├── miniprogram-personal-lite/# 微信小程序（个人版）
├── mobile-client/            # 移动端客户端
├── weilai-webhook/           # 文章发布 Webhook 示例
├── install.sh                # Linux 一键安装脚本
├── ecosystem.config.js       # PM2 进程配置
├── nginx.conf                # Nginx 反向代理示例
└── .env.example              # 环境变量示例（仅占位符）
~~~

---

## 环境要求

- Node.js（install.sh 在未安装时会尝试安装 Node.js 20）
- MySQL 数据库
- npm（仓库同时提供 package-lock.json 与 pnpm-lock.yaml）
- 可选：PM2（进程守护）、Nginx（反向代理）

---

## 安装与运行

### 方式一：Linux 一键安装脚本

~~~bash
chmod +x install.sh
./install.sh
~~~

脚本会检查 / 安装 Node.js、安装依赖、在缺少 .env 时从 .env.example 生成 .env、执行 prisma generate 与 npm run build，并使用 PM2 启动（默认端口 3000）。

### 方式二：手动安装

~~~bash
# 1. 安装依赖
npm install

# 2. 配置环境变量
cp .env.example .env
# 编辑 .env，至少填写 DATABASE_URL，并设置强随机的 JWT_SECRET、ENCRYPTION_KEY

# 3. 生成 Prisma Client
npx prisma generate

# 4. 开发模式
npm run dev

# 5. 生产构建与启动
npm run build
npm start
~~~

### 初始化网站

服务启动后，在浏览器访问 **/install** 进入安装向导（系统以 install.lock 文件判断是否已安装；已安装时访问 /install 会跳回首页），按提示完成：

1. 数据库配置：填写 MySQL 连接信息；
2. 站点设置：网站名称等基本信息；
3. 管理员设置：创建首个管理员账号。

安装完成后访问 **/admin** 登录后台，在「系统接口设置」中配置大模型、语音、微信、飞书等第三方密钥。

### 数据库结构变更

~~~bash
npx prisma migrate dev     # 开发环境
npx prisma db push         # 按 schema 同步结构
~~~

---

## 环境变量说明

完整示例见 [.env.example](.env.example)。下表只列出变量名与用途，**请勿把真实密钥写进代码或提交到仓库**。

| 变量名 | 用途 |
| --- | --- |
| DATABASE_URL | MySQL 连接串，格式 mysql://用户名:密码@主机:3306/数据库名 |
| JWT_SECRET | 登录会话 JWT 签名密钥，生产环境必须设置为强随机值 |
| ENCRYPTION_KEY | 后台保存的第三方密钥的加密密钥 |
| ADMIN_USERNAME / ADMIN_PASSWORD | 可选的管理员账号配置 |
| NEXT_PUBLIC_SITE_NAME / NEXT_PUBLIC_SITE_URL | 站点名称与站点地址 |
| DOUBAO_API_KEY / DOUBAO_API_SECRET / DOUBAO_APP_ID | 豆包相关密钥 |
| DEEPSEEK_API_KEY | DeepSeek 密钥 |
| COZE_API_KEY / COZE_BOT_ID | Coze（扣子）密钥与 Bot ID |
| GEMINI_API_KEY | Gemini 密钥 |
| TOAPIS_API_KEY | ToAPIs 密钥 |
| VOLC_* | 火山引擎 / 豆包语音、播客相关配置 |
| WECHAT_OA_APP_ID / WECHAT_OA_APP_SECRET / WECHAT_OA_TOKEN / WECHAT_OA_ENCODING_AES_KEY | 微信公众号消息回调配置 |
| WECHAT_MINI_PROGRAM_APPID / WECHAT_MINI_PROGRAM_SECRET | 微信小程序登录配置 |
| FEISHU_APP_ID / FEISHU_APP_SECRET / FEISHU_ENCRYPT_KEY / FEISHU_VERIFICATION_TOKEN / FEISHU_ADMIN_OPEN_ID | 飞书通知配置 |
| GROKBOT_API_KEY | 内容发布接口鉴权密钥 |
| BAIDU_TOKEN | 百度搜索资源平台推送 token |

---

## 部署建议

- 生产环境建议使用 PM2 守护进程（参考 ecosystem.config.js）并用 Nginx 反向代理（参考 nginx.conf）。
- next.config.ts 使用 standalone 输出，构建后会执行 scripts/copy-standalone-assets.mjs 复制静态资源。
- 上传文件保存在持久目录中，部署更新时请勿删除该目录。
- 主动欢迎背景音乐（public/audio/proactive-welcome-bgm/）为第三方音乐素材，未随开源包发布；如需使用请自行准备有授权的音频。
- Android 配套 App 安装包（public/downloads/android/*.apk）未随源码发布。

---

## 安全说明

- 本开源包已移除 .env.local 等环境文件、数据库文件、日志、备份文件，以及源码中硬编码的微信公众号、飞书、豆包等密钥，统一改为从环境变量读取或留空。
- 原站点 www.weilai.wang 的搜索引擎 / 平台站点所有权验证文件与验证码未包含在本包中，部署自己的站点时请使用自己的验证码。
- 部署前请务必修改 JWT_SECRET、ENCRYPTION_KEY、管理员密码与数据库密码。

---

## 技术支持与协助安装

**有偿提供基础支持，协助安装。**

如需部署协助、基础使用支持或定制开发，欢迎添加微信联系：

![个人微信二维码](docs/images/wechat-qr.png)

演示地址：[https://www.weilai.wang](https://www.weilai.wang)

---

## 开源协议

本项目遵循 MIT 协议。详见 [LICENSE](LICENSE)。
