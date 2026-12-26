# Steam Card

一个轻量、零 Node 专属依赖的动态 Steam 个人资料 SVG 卡片服务，基于 **TypeScript + Hono** 和 Web Standard APIs 构建，开箱支持同时部署到 **Cloudflare Workers** 与 **Vercel**。

## 功能特性

- **双平台部署**：同一套核心代码（`src/app.ts`），同时提供 Cloudflare Workers 入口（`src/worker.ts`）和 Vercel Edge Runtime 入口（`api/index.ts`）。
- **GitHub README 友好**：自动将 Steam 头像与游戏图标抓取并内联为 base64 Data URI，避免外链加载失败。
- **多种内置主题**：`dark`、`light`、`steam`、`tokyo-night`、`dracula`、`nord`、`catppuccin`。
- **灵活定制**：支持中英文切换、紧凑模式、透明背景、圆角/边框调整、自定义标题、按模块隐藏（头像/等级/统计/最近游戏/状态/页脚）。
- **演示模式**：未配置 `STEAM_API_KEY` 时，也可通过 `?steamid=demo` 直接预览卡片样式。
- **交互式预览首页**：访问 `/` 即可实时调整参数并一键复制 URL / Markdown / HTML 代码。
- **优雅错误处理**：当 Steam ID 无效、用户不存在或未配置密钥时，返回样式统一的 SVG 错误提示卡片。

## API 端点

| 路径 | 说明 |
| --- | --- |
| `GET /` | 交互式卡片预览与代码生成页 |
| `GET /api/card` / `GET /api/card.svg` | 生成 Steam SVG 卡片 |
| `GET /card/:id` / `GET /card/:id.svg` | 通过路径参数直接生成卡片 |
| `GET /api/profile` | 返回标准化后的 Steam 资料 JSON |
| `GET /api/health` | 健康检查端点 |

### 查询参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `steamid` / `id` | `DEFAULT_STEAM_ID` | 支持 17 位 SteamID64、自定义 URL 名、完整个人主页 URL 或 `demo` |
| `theme` | `dark` | `dark` \| `light` \| `steam` \| `tokyo-night` \| `dracula` \| `nord` \| `catppuccin` |
| `lang` | `zh` | `zh` \| `en` |
| `compact` | `false` | 紧凑模式（隐藏最近游玩列表） |
| `transparent` | `false` | 透明背景 |
| `border` | `true` | 是否显示边框 |
| `radius` | `14` | 圆角半径（`0`–`28`） |
| `title` | 昵称 | 自定义卡片标题 |
| `hide` | 空 | 逗号分隔隐藏模块：`avatar,level,stats,recent,status,footer` |

### GitHub README 使用示例

```markdown
![Steam Card](https://your-domain.com/api/card?steamid=76561198000000000&theme=tokyo-night&lang=zh)
```

## 环境变量

前往 [Steam Web API Key](https://steamcommunity.com/dev/apikey) 申请密钥：

| 变量名 | 必填 | 说明 |
| --- | --- | --- |
| `STEAM_API_KEY` | 是（使用真实数据时） | Steam Web API Key |
| `DEFAULT_THEME` | 否 | 默认主题（默认 `dark`） |
| `DEFAULT_LANG` | 否 | 默认语言（默认 `zh`） |
| `DEFAULT_STEAM_ID` | 否 | 未传 `steamid` 参数时的默认 SteamID64 或自定义 URL 名 |

## 本地开发与验证

```bash
npm install
npm test
npm run typecheck
npm run build
```

本地启动 Cloudflare Workers 开发服务器：

```bash
# 创建 .dev.vars 并填入 STEAM_API_KEY=xxx（可选）
npm run dev:cf
```

## 部署指南

### 部署到 Cloudflare Workers

1. 登录 Cloudflare 并设置密钥：
   ```bash
   npx wrangler login
   npx wrangler secret put STEAM_API_KEY
   ```
2. 部署：
   ```bash
   npm run deploy:cf
   ```

### 部署到 Vercel

1. 将本仓库导入 Vercel（自动识别 `vercel.json` 与 `api/index.ts` Edge Runtime）。
2. 在 Vercel 项目 **Settings → Environment Variables** 中添加 `STEAM_API_KEY`（可选添加 `DEFAULT_THEME`、`DEFAULT_LANG`、`DEFAULT_STEAM_ID`）。
3. 触发部署即可（或本地执行 `npm run deploy:vercel`）。
