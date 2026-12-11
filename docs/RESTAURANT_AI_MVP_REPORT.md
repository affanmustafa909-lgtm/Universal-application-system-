# Restaurant AI MVP + Voice — Delivery Report

**Date:** 11 December 2026  
**Scope:** Plan 1B / 2A (MVP + Voice). Phases 6–13 and AI Camera excluded.

---

## 1. Features successfully implemented

| Feature | Status |
| --- | --- |
| Analytics tools wrapping live billing/reports/inventory/accounting/kitchen | Implemented and unit-smoke tested (sales util) |
| `GET /v1/restaurant-ai/insights` dashboard payload | Implemented |
| `GET /v1/restaurant-ai/status` | Implemented |
| OpenAI tool-calling chat (`POST /v1/restaurant-ai/chat`) | Implemented (requires `OPENAI_API_KEY`) |
| Conversation CRUD (org + user scoped) | Implemented |
| Dashboard **AI Insights** panel | Implemented |
| `/pops/assistant` AI Assistant page | Implemented |
| Nav + shell entry (not `ai/` path) | Implemented |
| Browser Web Speech STT/TTS (EN / Urdu) | Implemented |
| Tenant / systemType / branchScope / permission gating | Implemented |
| Honest data limitations (no CRM fixtures, no todaysConsumption) | Implemented |

---

## 2. Frontend files changed / added

**Added**

- `apps/launcher/src/pops/api/restaurantAi.ts`
- `apps/launcher/src/pops/components/dashboard/AiInsightsPanel.tsx`
- `apps/launcher/src/pops/pages/modules/RestaurantAiAssistantPage.tsx`
- `apps/launcher/src/pops/lib/restaurantAiVoice.ts`
- `packages/contracts/src/restaurant-ai.ts`
- `packages/database-pg/src/schema/restaurant-ai.ts`
- `packages/database-pg/sql/ensure_restaurant_ai_tables.sql`
- `docs/RESTAURANT_AI_MVP_REPORT.md`

**Updated**

- `apps/launcher/src/pops/pages/PopsDashboardPage.tsx`
- `apps/launcher/src/pops/spec/modules.ts`
- `apps/launcher/src/pops/lib/roleAccess.ts`
- `apps/launcher/src/pops/layouts/PopsShell.tsx`
- `apps/launcher/src/pops/layouts/popsNavIcons.tsx`
- `apps/launcher/src/routes/restaurantRoutes.tsx`
- `apps/launcher/src/lib/routePrefetch.ts`
- `packages/contracts/src/index.ts`
- `packages/contracts/src/users.ts` (`pops.ai.assistant`)
- `packages/database-pg/src/schema/index.ts`
- `docs/README.md`

---

## 3. Backend files changed / added

**Added**

- `api/src/restaurant-ai/restaurant-ai.module.ts`
- `api/src/restaurant-ai/restaurant-ai.controller.ts`
- `api/src/restaurant-ai/restaurant-ai.service.ts`
- `api/src/restaurant-ai/restaurant-ai-tools.service.ts`
- `api/src/restaurant-ai/openai-chat.client.ts`
- `api/src/restaurant-ai/restaurant-ai-sales.util.ts`
- `api/src/restaurant-ai/restaurant-ai-sales.util.spec.ts`
- `packages/contracts/src/restaurant-ai.ts`
- `packages/database-pg/src/schema/restaurant-ai.ts`
- `packages/database-pg/sql/ensure_restaurant_ai_tables.sql`

**Updated**

- `api/src/app.module.ts`
- `api/scripts/ensure-schema.mjs`
- `packages/contracts/src/index.ts`
- `packages/contracts/src/users.ts`
- `packages/database-pg/src/schema/index.ts`
- `.env.example`

---

## 4. New APIs

| Method | Path |
| --- | --- |
| GET | `/v1/restaurant-ai/status` |
| GET | `/v1/restaurant-ai/insights?branchCode=&from=&to=` |
| POST | `/v1/restaurant-ai/chat` |
| GET | `/v1/restaurant-ai/conversations` |
| GET | `/v1/restaurant-ai/conversations/:id` |
| POST | `/v1/restaurant-ai/conversations` |
| DELETE | `/v1/restaurant-ai/conversations/:id` |

Guards: JWT + permissions (`pops.ai.assistant` \| `pops.users.manage` \| `*`) + `RequireSystemType("restaurant","ice_cream")`.

---

## 5. Database migrations

- Tables: `pops_ai_conversations`, `pops_ai_messages`
- Applied via `packages/database-pg/sql/ensure_restaurant_ai_tables.sql` loaded from `api/scripts/ensure-schema.mjs` on Railway boot (idempotent `CREATE TABLE IF NOT EXISTS`).

---

## 6. AI provider and speech

| Concern | Choice |
| --- | --- |
| LLM | OpenAI Chat Completions via raw `fetch` (no SDK), model `gpt-4o-mini` (override with `OPENAI_MODEL`) |
| Speech-to-text | Browser Web Speech API |
| Text-to-speech | Browser `speechSynthesis` |
| Languages | `en-US`, `ur-PK` (browser-dependent) |

---

## 7. Environment variables / Super Admin control

| Source | Purpose |
| --- | --- |
| **Super Admin → Settings → LLM / Restaurant AI** | Preferred: enable/disable, provider (`openai` / `openrouter` / `groq`), model, per-provider API keys |
| `OPENAI_API_KEY` / `OPENROUTER_API_KEY` / `GROQ_API_KEY` | Fallback when the matching Super Admin key is empty |
| `OPENAI_MODEL` | Optional model override default |

Priority: platform settings for active provider (when enabled + key) → matching env → none.  
GET `/v1/platform/settings` never returns raw API keys (masked hints only).

---

## 8. Tests performed

| Test | Result |
| --- | --- |
| `restaurant-ai-sales.util` smoke (tsx asserts) | Pass |
| `@platform/contracts` build | Pass |
| `@platform/database-pg` build | Pass |
| `@platform/api` `tsc --noEmit` | Pass |
| Manual browser EN/Urdu mic / live chat against Railway | **Not run in this session** (needs deployed schema + API key + UI login) |

---

## 9. Partially implemented / deferred

| Item | Status |
| --- | --- |
| Invoice OCR (Phase 6) | Not implemented (deferred by plan) |
| Menu food-cost deep AI (Phase 7) | Not implemented |
| Kitchen/workforce deep modules (Phase 8) | Limited kitchen mins only in MVP tools |
| Recommendation engine product (Phase 9) | Light recommendation strings on insights only |
| Server-side Whisper / OpenAI TTS | Not implemented (browser speech only) |
| End-to-end live chat QA on production | Awaiting configuration / deploy |

---

## 10. Features requiring external configuration

- Set `OPENAI_API_KEY` on the Railway API service.
- Redeploy / run ensure-schema so AI tables exist.
- Grant `pops.ai.assistant` (included on admin/manager templates going forward; existing memberships may need refresh).

---

## 11. Remaining issues / notes

- Browser speech quality for Urdu depends on the client OS/browser language packs.
- Inventory seed data on empty branches can still appear in low-stock tools; limitations text warns about seed data.
- Tool registry is pluggable for later Phase 6–13 handlers without rewriting orchestration.

---

## Status legend (plan requirement)

| Feature | Classification |
| --- | --- |
| Analytics APIs + insights | Implemented and tested (typecheck + util smoke) |
| Text AI Assistant | Implemented but awaiting configuration (`OPENAI_API_KEY`) for live LLM |
| Voice I/O | Implemented (browser); awaiting manual device QA |
| Security / tenancy | Implemented (guards + org/user scoped conversations) |
| Phases 6–13 | Not implemented |
