# POST BRIDGE Mini

Cross-post preflight and per-platform text adaptation for eight social platforms. Validation-stage project of the 08_SaaS复刻项目 series.

## What it does

- Write one draft, pick platforms, get platform-ready text.
- Enforces character limits and platform URL policies (X counts URLs as 23 characters; Instagram and TikTok move links to a first comment).
- Returns structured issues, first-comment text, hashtag warnings and media rules.
- Exposes the same engine via REST (`/api/adapt`, `/api/platforms`, `/api/health`, `/api/mcp/tools`).
- No login, no database, no stored user content.

## What it explicitly does not do

No OAuth account connection, no publishing, no scheduling backend, no media upload, no billing, no team workspaces. See the PRD in the parent directory for the reasoning.

## Local development

```bash
# Static preview (APIs unavailable; the UI falls back to the local rule engine)
npx serve .
# or
python -m http.server 8080
```

## Tests

```bash
node tests/run-tests.mjs
```

## Deployment

Direct upload to Cloudflare Pages. See `DEPLOY_GITHUB.md`.

Git auto-deploy is enabled: every push to main triggers a Cloudflare Pages production deployment.
