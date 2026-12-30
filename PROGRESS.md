# Build Progress

Tracking the build order from [PLAN.md](PLAN.md).

| Phase | Description | Status |
|-------|-------------|--------|
| 1 | Scaffold: SvelteKit + Tailwind + Supabase client, config, env, migrations, RLS | Done |
| 2 | Subscribe flow: /api/subscribe, double opt-in, confirm/unsubscribe, embed.js | Done |
| 3 | Editor core: Tiptap standard blocks, image upload, variants, autosave, drafts | Done |
| 4 | Renderers: shared traversal, web + email renderers, fixture post, email shell | Done |
| 5 | Send pipeline: queue snapshot, cron drain, idempotency, webhooks, suppression | Done |
| 6 | Image-forward blocks: gallery, before/after, photo+text, full-bleed | Done |
| 7 | Admin polish: subscribers CSV, campaigns list, settings, dashboard | Done |
| 8 | Setup experience: /setup diagnostics, README, Deploy button | Done |

## Log

- 2026-08-08: Started Phase 1.
- 2026-08-08: Phase 1 done. SvelteKit (Svelte 5) + Tailwind 4 + Vercel adapter scaffold; `newsletter.config.ts`; env helper with human-readable missing-var errors; Supabase service-role client; auth hooks guarding `/admin` (login page included); migration `supabase/migrations/0001_init.sql` with all tables, RLS, and the `post-images` storage bucket. `npm run check` and `npm run build` pass.
- 2026-08-08: Phase 2 done. `POST /api/subscribe` (zod validation, honeypot, per-IP rate limit, CORS locked to configured siteUrl + localhost, accepts JSON and plain form posts); double opt-in confirmation email via Resend with hourly idempotency keys; `GET /api/confirm`; `GET`+`POST /api/unsubscribe` (RFC 8058 one-click); `/embed.js` dependency-free signup widget; `/subscribed` landing page for the no-JS form fallback; `docs/embed.md`.
- 2026-08-08: Phase 3 done. Tiptap 2 editor at `/admin/compose` (auto-creates a draft, redirects to `/admin/compose/[id]`): standard blocks 1-8 (paragraph+marks, H2/H3, image, quote + pull quote, lists, divider, button, embed-by-URL), slash menu, markdown shortcuts, drag handle, paste/drop image upload. Images upload direct-to-Storage via signed URLs (bypasses Vercel body limit), then `/api/admin/uploads/process` strips EXIF and generates 480/800/1600 JPEG variants with sharp, deleting the raw original. Debounced autosave to `PATCH /api/admin/campaigns/[id]` (drafts only); word count in the compose header; alt-text warning on image blocks; `/api/admin/unfurl` resolves YouTube/Vimeo oEmbed at insert time (Instagram falls back to a link card).
- 2026-08-08: Phase 4 done. Shared inline/mark rendering in `src/lib/render/inline.ts`; web renderer (`renderWeb`) and email renderer (`renderEmail`) covering blocks 1-8 with table-based email fallbacks, inline styles, 600px column, explicit image dimensions, ≤800w variants; email shell with logo, accent color, CAN-SPAM footer, and `{{UNSUB_URL}}` placeholder for send-time personalization; fixture post exercising every block; 9 vitest tests (`npm test`) rendering both outputs; compose page gained Edit/Web/Email preview toggle, Gmail ~102KB clip warning, and send-test-to-self.
- 2026-08-08: Phase 5 done. Send button queues a campaign: HTML rendered once into `campaigns.rendered_html` (migration 0002), active subscribers snapshotted into `sends`. `/api/cron/send` (every minute via `vercel.json`, `CRON_SECRET`-protected) drains batches of 80 through Resend's batch endpoint with batch idempotency keys; claiming is atomic via the `claim_queued_sends` Postgres function (`for update skip locked`), which also fails-out rows whose subscriber went inactive after queueing — suppression enforced in the query. Per-recipient personalization is only the unsubscribe URL substituted into pre-rendered HTML; every email carries List-Unsubscribe + List-Unsubscribe-Post headers. `/api/webhooks/resend` verifies signatures and flips send + subscriber status on bounce/complaint (never downgrading a bounce to delivered).
- 2026-08-08: Phase 6 done. Blocks 9-12 as Tiptap nodes with in-block upload UIs (gallery 2-6 images + shared caption; before/after with editable labels; photo+text with side toggle and editable rich text via contentDOM; full-bleed hero). Both renderers extended: web uses grid/flex, email uses fluid-hybrid inline-block 2-up cells that stack on narrow clients, 480w variants for grid cells, and a per-block padding shell rework so full-bleed truly spans the 600px column (≤1200w variant). Fixture + tests extended (11 passing).
- 2026-08-08: Phase 7 done. Admin nav layout with logout; dashboard with per-status subscriber counts and recent posts; subscribers page (search, pagination, manual add, unsubscribe, CSV import assuming prior consent, streaming CSV export); campaigns list with per-send delivery stats and draft deletion; settings page storing runtime `fromName`/`replyTo` overrides in the settings table — now used by the broadcast cron, test send, and confirmation emails.
- 2026-08-08: Phase 8 done. `/setup` first-run diagnostics (env vars, tables, queue function, storage bucket, admin account, Resend key + sending-domain verification) with plain-English fixes, plus first-admin creation (only ever the first account); Send now kicks an immediate queue drain so small lists go out without waiting for cron; README rewritten for non-technical deployers (numbered Supabase/Resend/Vercel steps, DNS explained in plain language, env var table, Deploy-to-Vercel button, webhook setup, embed snippet); MIT LICENSE added.

## v1 complete

All 8 phases of the build order are done: `npm run check` (0 errors), `npm test` (11 tests), and `npm run build` (Vercel adapter) all pass. Remaining before calling v1 shipped, per PLAN.md's quality bar: eyeball the fixture email in real clients (Gmail web/iOS, Apple Mail, Outlook web) using "Send test to me", and swap the real GitHub repo URL into the README deploy button. v1.5 (hosted `/p/[slug]` post pages + archive) is deliberately not started.

## v1.5: public archive

- 2026-12-05: Hosted post pages at `/p/[slug]` and the list at `/archive`, both server-rendered with the web renderer and a no-JS signup form. Slugs are `<subject>-<first 8 hex of the campaign id>`, resolved by a uuid range query, so there is no slug column and no new migration. The email shell takes an optional web URL and prints a "View in browser" link (send, test send, and preview all pass it). Posts are public once queued/sending/sent; drafts open only for the logged-in admin as a preview. "Hide from archive" in Admin → Campaigns stores hidden ids in the `settings` table (`archiveHidden`): hidden posts are unlisted and noindex but their link keeps working. `publicArchive: false` in the config turns it all off. Tests: 17 passing.

## Signup abuse fix

- 2026-12-30: Two-step signup (`src/lib/server/signup-check.ts`): the first `POST /api/subscribe` stores and sends nothing, it returns an HMAC-signed token (keyed off `CRON_SECRET`, bound to the address, valid from 1 second to 30 minutes) that a second button press sends back. No new env vars or migration. Confirmation emails are limited to one per address per day through the Resend idempotency key. `GET /api/confirm` now only shows a button and `POST /api/confirm` does the confirming, so mail scanners can't confirm by opening the link. The owner gets an email at `replyTo` when someone confirms.
