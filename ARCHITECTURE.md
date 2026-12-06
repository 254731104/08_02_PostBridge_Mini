# POST BRIDGE Mini — 架构契约

版本：v1.0（2026-12-05）。所有模块按本文件对齐；改动契约必须先改本文件。

## 1. 技术栈

Cloudflare Pages（静态站点 + Pages Functions），零数据库、零登录、零付费依赖。规则引擎为纯 ES Module，浏览器与 Worker 共用。

## 2. 目录与职责

| 路径 | 职责 |
|---|---|
| `lib/rules.js` | 唯一规则源：平台规格、字数口径、链接策略、适配函数 |
| `functions/api/health.js` | 健康检查 |
| `functions/api/platforms.js` | 平台规则表 |
| `functions/api/adapt.js` | 适配主端点 |
| `functions/api/mcp/tools.js` | Agent 工具清单 |
| `js/app.js` | 编辑器交互，优先调 API，失败降级到本地规则引擎 |
| `css/main.css` | 设计系统：4px 网格、CSS 变量、亮/暗主题、响应式 |

## 3. 规则引擎接口

```js
export const PLATFORMS = [{ id, name, limit, countMode, linkPolicy, hashtagMax, mediaRule, notes }]
export function adaptPost({ text, platforms, overrides = {}, options = {} }) -> {
  success: true,
  results: [{
    platform, name, text, length, limit, status, issues: [{code, message, severity}],
    firstComment: string|null, mediaRule, adapted: boolean
  }],
  meta: { count: n, generatedAt: ISO, engine: 'postbridge-mini/1.0' }
}
```

`status` 取值：`ok` / `warning` / `error`。`severity` 取值：`info` / `warning` / `error`。

字数口径：默认按 Unicode 字符数；`x-weighted` 模式下每个 URL 计 23 字符、emoji（表情符号）与 CJK（中日韩）字符计 2，按twitter-text 权重区间实现；`url-23` 模式下每个 URL 计 23 字符（Mastodon 口径）；`graphemes` 模式按用户可见字形计数且 URL 计全文（Bluesky API 口径，官方 App 显示会缩写但 API 不缩写）。`linkPolicy: 'first-comment'` 时从正文剥离 URL 并写入 `firstComment`。

## 4. HTTP 接口

| 方法 | 路径 | 请求 | 响应 |
|---|---|---|---|
| GET | `/api/health` | — | `{success:true, service, version, time}` |
| GET | `/api/platforms` | — | `{success:true, platforms:[...]}` |
| POST | `/api/adapt` | `{text, platforms:[id], overrides?:{}, options?:{}}` | 同 `adaptPost` 结果；错误 `{success:false,error:{code,message}}` |
| GET | `/api/mcp/tools` | — | `{success:true, tools:[{name,description,inputSchema}]}` |

所有 API 返回 `Access-Control-Allow-Origin: *` 与 `Content-Type: application/json; charset=utf-8`，预检请求返回 204。

输入约束：`text` 为字符串且 1 ≤ 长度 ≤ 10000；`platforms` 为 1–8 个合法 id；`overrides` 的值必须是字符串且 ≤ 10000 字符。违规返回 400。

## 5. 安全与隐私

- 不接收账号、令牌、邮箱；不落盘任何用户输入。
- 不在前端或代码内写密钥；Pages 项目无需环境变量。
- 站点仅用 `pages.dev` 域名；canonical / OG / sitemap 全部使用真实部署域名。
