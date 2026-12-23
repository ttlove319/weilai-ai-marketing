# 未来已来 AI 门户 (My AI Portfolio)

这是一个基于 Next.js 开发的沉浸式 AI 门户系统，集成了语音交互、动态头像、内容管理以及强大的 RBAC 权限体系。

## 🚀 一键安装部署

系统现在支持一键自动化部署和 Web 安装向导，即使在新的主机上也能快速上线。

### 1. 克隆代码并运行部署脚本

在您的新服务器上，执行以下命令：

```bash
git clone https://github.com/ttlove319/weilai2.git
cd weilai2
chmod +x install.sh
./install.sh
```

该脚本将自动完成：
- 运行环境检查 (Node.js)
- 项目依赖安装 (`npm install`)
- 配置文件初始化
- 项目自动化构建 (`npm run build`)

### 2. 启动服务

使用 PM2（推荐）或直接启动：

```bash
# 使用 PM2 启动
pm2 start npm --name "ai-portal" -- start

# 或者直接启动
npm start
```

### 3. Web 安装向导

服务启动后，在浏览器中访问您的域名或 IP 地址（例如 `http://your-server-ip:3000`）。系统会自动识别未安装状态并跳转到 **`/install`** 安装页面。

按照向导指引：
1. **数据库配置**：填写您的 MySQL 数据库连接信息。
2. **站点设置**：设置网站名称和基本信息。
3. **管理员设置**：创建首个超级管理员账号。

点击“开始安装”，系统将自动完成数据库建模和初始数据填充。

---

## 🛠 功能特性

- **RBAC 权限系统**：精细化的用户、角色及权限编码管理。
- **AI 交互大脑**：支持豆包（Doubao）、DeepSeek 等多种 AI 模型集成。
- **语音与视觉**：集成了实时语音交互和动态数字人头像。
- **采集管理**：内置热点资讯采集与自动化发布功能。
- **安全加固**：全接口权限校验、登录频率限制及敏感数据脱敏。

## 📖 开发者指南

### 开发环境运行

```bash
npm run dev
```

### 数据库迁移

如果您修改了 `prisma/schema.prisma`，请运行：

```bash
npx prisma migrate dev
```

## 📄 开源协议

本项目遵循 MIT 协议。
