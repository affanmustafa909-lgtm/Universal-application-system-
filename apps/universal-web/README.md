# Universal Web (suite)

Browser build of the full Universal Application System (`PLATFORM_EDITION=suite`) against the live Railway API.

## Local

```bash
# From monorepo root
pnpm --filter universal-web build
pnpm --filter universal-web preview
```

## Vercel (GitHub)

1. Import `affanmustafa909-lgtm/Universal-application-system-` in [Vercel](https://vercel.com/new)
2. **Root Directory:** `apps/universal-web`
3. Framework: Other (uses `vercel.json`)
4. Env: `VITE_API_BASE_URL=https://backend-system-production-28a3.up.railway.app`
5. Deploy

On Railway API, add the Vercel URL to `CORS_ORIGINS`.
