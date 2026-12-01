# Taqreeb Web (browser)

Banquet-hall ERP UI for Chrome / Safari. Builds the shared launcher with `PLATFORM_EDITION=taqreeb` against the live Railway API.

## Local

```bash
# From monorepo root
pnpm --filter @platform/launcher exec cross-env PLATFORM_EDITION=taqreeb vite --host 127.0.0.1 --port 1420
```

Or from this package after install:

```bash
pnpm --filter taqreeb-web build
pnpm --filter taqreeb-web preview
```

Demo login: `admin.taqreeb@hall.demo` (seed password from backend).

## Vercel

Root directory: `apps/taqreeb-web`. Set `VITE_API_BASE_URL` if overriding the default Railway API.
