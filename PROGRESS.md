# Build Progress

Tracking the build order from [PLAN.md](PLAN.md).

| Phase | Description | Status |
|-------|-------------|--------|
| 1 | Scaffold: SvelteKit + Tailwind + Supabase client, config, env, migrations, RLS | Done |
| 2 | Subscribe flow: /api/subscribe, double opt-in, confirm/unsubscribe, embed.js | Done |
| 3 | Editor core: Tiptap standard blocks, image upload, variants, autosave, drafts | In progress |
| 4 | Renderers: shared traversal, web + email renderers, fixture post, email shell | Not started |
| 5 | Send pipeline: queue snapshot, cron drain, idempotency, webhooks, suppression | Not started |
| 6 | Image-forward blocks: gallery, before/after, photo+text, full-bleed | Not started |
| 7 | Admin polish: subscribers CSV, campaigns list, settings, dashboard | Not started |
| 8 | Setup experience: /setup diagnostics, README, Deploy button | Not started |

## Log

- 2026-08-08: Started Phase 1.
- 2026-08-08: Phase 1 done. SvelteKit (Svelte 5) + Tailwind 4 + Vercel adapter scaffold; `newsletter.config.ts`; env helper with human-readable missing-var errors; Supabase service-role client; auth hooks guarding `/admin` (login page included); migration `supabase/migrations/0001_init.sql` with all tables, RLS, and the `post-images` storage bucket. `npm run check` and `npm run build` pass.
- 2026-08-08: Phase 2 done. `POST /api/subscribe` (zod validation, honeypot, per-IP rate limit, CORS locked to configured siteUrl + localhost, accepts JSON and plain form posts); double opt-in confirmation email via Resend with hourly idempotency keys; `GET /api/confirm`; `GET`+`POST /api/unsubscribe` (RFC 8058 one-click); `/embed.js` dependency-free signup widget; `/subscribed` landing page for the no-JS form fallback; `docs/embed.md`.
