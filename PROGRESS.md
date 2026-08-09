# Build Progress

Tracking the build order from [PLAN.md](PLAN.md).

| Phase | Description | Status |
|-------|-------------|--------|
| 1 | Scaffold: SvelteKit + Tailwind + Supabase client, config, env, migrations, RLS | Done |
| 2 | Subscribe flow: /api/subscribe, double opt-in, confirm/unsubscribe, embed.js | Done |
| 3 | Editor core: Tiptap standard blocks, image upload, variants, autosave, drafts | Done |
| 4 | Renderers: shared traversal, web + email renderers, fixture post, email shell | Done |
| 5 | Send pipeline: queue snapshot, cron drain, idempotency, webhooks, suppression | In progress |
| 6 | Image-forward blocks: gallery, before/after, photo+text, full-bleed | Not started |
| 7 | Admin polish: subscribers CSV, campaigns list, settings, dashboard | Not started |
| 8 | Setup experience: /setup diagnostics, README, Deploy button | Not started |

## Log

- 2026-08-08: Started Phase 1.
- 2026-08-08: Phase 1 done. SvelteKit (Svelte 5) + Tailwind 4 + Vercel adapter scaffold; `newsletter.config.ts`; env helper with human-readable missing-var errors; Supabase service-role client; auth hooks guarding `/admin` (login page included); migration `supabase/migrations/0001_init.sql` with all tables, RLS, and the `post-images` storage bucket. `npm run check` and `npm run build` pass.
- 2026-08-08: Phase 2 done. `POST /api/subscribe` (zod validation, honeypot, per-IP rate limit, CORS locked to configured siteUrl + localhost, accepts JSON and plain form posts); double opt-in confirmation email via Resend with hourly idempotency keys; `GET /api/confirm`; `GET`+`POST /api/unsubscribe` (RFC 8058 one-click); `/embed.js` dependency-free signup widget; `/subscribed` landing page for the no-JS form fallback; `docs/embed.md`.
- 2026-08-08: Phase 3 done. Tiptap 2 editor at `/admin/compose` (auto-creates a draft, redirects to `/admin/compose/[id]`): standard blocks 1-8 (paragraph+marks, H2/H3, image, quote + pull quote, lists, divider, button, embed-by-URL), slash menu, markdown shortcuts, drag handle, paste/drop image upload. Images upload direct-to-Storage via signed URLs (bypasses Vercel body limit), then `/api/admin/uploads/process` strips EXIF and generates 480/800/1600 JPEG variants with sharp, deleting the raw original. Debounced autosave to `PATCH /api/admin/campaigns/[id]` (drafts only); word count in the compose header; alt-text warning on image blocks; `/api/admin/unfurl` resolves YouTube/Vimeo oEmbed at insert time (Instagram falls back to a link card).
- 2026-08-08: Phase 4 done. Shared inline/mark rendering in `src/lib/render/inline.ts`; web renderer (`renderWeb`) and email renderer (`renderEmail`) covering blocks 1-8 with table-based email fallbacks, inline styles, 600px column, explicit image dimensions, ≤800w variants; email shell with logo, accent color, CAN-SPAM footer, and `{{UNSUB_URL}}` placeholder for send-time personalization; fixture post exercising every block; 9 vitest tests (`npm test`) rendering both outputs; compose page gained Edit/Web/Email preview toggle, Gmail ~102KB clip warning, and send-test-to-self.
