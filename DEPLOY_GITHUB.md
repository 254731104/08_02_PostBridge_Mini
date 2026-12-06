# POST BRIDGE Mini 部署与运维

## 当前部署方式（2026-12-06 起）

Cloudflare Pages，**Connect to Git（连接 Git 仓库）** 模式，项目名 `postbridge-mini`，项目 ID `4bacbbe8-05a1-4ea3-8c52-f2cd5205e69e`，账号 Vizone（ID `b149672d98dcf7f176a283bf30ced352`）。源码仓库 `git@github.com:254731104/08_02_PostBridge_Mini.git`，生产分支 `main`。推送到 `main` 即自动构建部署，无需手动命令。

构建配置：Framework preset（框架预设）= None，Build command（构建命令）留空，Output directory（输出目录）= `/`。

日常更新只需：

```bash
git add -A && git commit -m "..." && git push origin main
```

旧的 direct-upload（直接上传）项目已被释放，以便 Git 项目沿用同一域名。手动 `wrangler pages deploy` 只作为紧急回退手段，不再作为常规路径。

## 资源与配置

- 无 KV、无 R2、无环境变量、无密钥。
- 域名：`https://postbridge-mini.pages.dev`（部署后以实际返回的 pages.dev 域名为准，canonical/OG/sitemap 同步更新）。
- API 令牌只保存在本机临时文件，不写入项目文件、文档或记忆文件。

## 网络事实（继承 08_01 实测）

- `api.cloudflare.com` 可达；`dash.cloudflare.com` 在本机命令行常被 WAF 拦截。
- GitHub HTTPS 不通，SSH（22 端口）通；推送代码用 SSH remote。
- 创建 Cloudflare 令牌优先走浏览器会话的后台 API；令牌值只在创建响应中出现一次。

## 部署后验证

```bash
BASE=https://postbridge-mini.pages.dev
curl -s -o /dev/null -w "%{http_code}\n" "$BASE/"
curl -s "$BASE/api/health"
curl -s "$BASE/api/platforms" | head -c 200
curl -s -X POST "$BASE/api/adapt" -H 'Content-Type: application/json' \
  -d '{"text":"Hello https://example.com","platforms":["x","instagram"]}'
```

页面逐路径验证见上层目录 `BROWSER_QA_REPORT.md`。

## Git 留存

```bash
git init
git remote add origin git@github.com:254731104/<新仓库>.git
git add -A && git commit -m "POST BRIDGE Mini validation build"
git push -u origin main
```

`.gitignore` 必须包含 `node_modules/`。
