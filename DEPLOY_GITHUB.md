# POST BRIDGE Mini 部署与运维

## 当前部署方式

Cloudflare Pages，direct-upload（直接上传），项目名 `postbridge-mini`，账号 Vizone（ID `b149672d98dcf7f176a283bf30ced352`）。

部署命令：

```bash
export CLOUDFLARE_API_TOKEN="<部署令牌，不写入文件>"
cd site
./node_modules/.bin/wrangler pages deploy . --project-name=postbridge-mini --branch=main --commit-dirty=true
```

若 `site/node_modules` 不存在，可从 08_01 项目复用 wrangler：

```bash
cp -r "../08_01_Web3Forms_无后端表单服务/site/node_modules" ./node_modules
```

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
