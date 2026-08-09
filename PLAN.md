# Painter Newsletter Template

A self-hostable, clone-and-deploy newsletter tool for sign painters (and anyone else) who already have their own website and want to bolt on a mailing list they fully control. Built once as an open source template. Each user deploys their own copy on their own Vercel \+ Supabase \+ Resend accounts. The maintainer runs nothing and holds no user data.

## Goals

- One-person newsletter: collect subscribers via an embeddable form, write visually rich posts, send email broadcasts, handle unsubscribes.  
- An editor at least as good as Substack's for the core experience: rich text, images, captions, drag to reorder, paste-to-upload. Plus a few image-forward blocks Substack doesn't have, because the target users are visual craftspeople posting process and finished work.  
- Deployable by a non-developer following a README and a "Deploy to Vercel" button. Assume the deployer has never used a terminal.  
- Zero shared infrastructure. Every deployment is fully isolated: own database, own storage, own sending domain, own bill.  
- Minimal configuration. One config file. No plugin system, no themes, no multi-user.

## Non-Goals (do not build these)

- Multi-tenancy of any kind. One deployment \= one sender.  
- Payments, paid subscriptions, Stripe.  
- A public blog/archive site in v1. Users already have websites. (Hosted web version of each post is v1.5, see below.)  
- Video uploads. Embeds by URL only.  
- Comments, likes, or any social features.  
- Analytics dashboards beyond basic counts (subscribers, sends, opens if trivial, bounces).  
- Custom theming beyond the config file values.  
- A plugin/extension system for the editor. The block list below is the block list.

## Stack

- SvelteKit (latest, Svelte 5), deployed on Vercel  
- Tiptap 2 (ProseMirror) for the editor, with custom node extensions for the special blocks  
- Supabase: Postgres, Auth (single admin user), Storage for images  
- Resend for email delivery (transactional \+ broadcast), webhooks for bounces/complaints  
- Tailwind for styling  
- TypeScript throughout

## Editor

Tiptap-based block editor at `/admin/compose`. Behavior parity with Substack where it counts:

- Slash command menu to insert blocks  
- Paste or drag-drop an image anywhere to upload and insert it  
- Drag handle to reorder blocks  
- Markdown shortcuts while typing (`##` for heading, `**` bold, `>` quote, `---` divider)  
- Autosave drafts every few seconds  
- Word count, and an email-size warning when the rendered email approaches Gmail's \~102KB clipping threshold

### Block types (complete list, do not extend without discussion)

Standard (Substack parity):

1. Paragraph, with bold / italic / strikethrough / link / inline code  
2. Headings (H2, H3 only; H1 is the post title)  
3. Image: single image, optional caption, optional link, size option (normal / wide)  
4. Blockquote and pull quote (pull quote \= larger, accent-colored variant)  
5. Bulleted and numbered lists  
6. Divider  
7. Button: label \+ URL, styled with accent color (Substack has this; useful for "book a project" / "see the shop" links)  
8. Embed by URL: YouTube, Vimeo, Instagram post. Rendered as an unfurled card in email (thumbnail image \+ title \+ link), real embed in web preview.

Better-than-Substack, image-forward (the differentiators): 9\. Gallery: 2-6 images in a grid with a shared optional caption. Email fallback: 2-up rows using table layout, degrades to stacked on narrow clients. 10\. Before/After pair: two images side by side, labeled. For process work, patina, restoration, layout-to-finished shots. Email fallback: side by side via table, stacked on mobile. 11\. Photo \+ text split: image left or right with text wrapping alongside. Email fallback: table-based two-column, stacked on mobile. 12\. Full-bleed image: edge-to-edge within the email's content width, no caption chrome. For hero shots of finished signs.

### Image handling

- Upload to Supabase Storage bucket `post-images`, public read.  
- On upload, generate resized variants server-side (e.g. 480 / 800 / 1600 wide) with `sharp` in a SvelteKit server route so emails never embed a 12MB phone photo. Store original \+ variants; email renderer always uses \<=800w variants except full-bleed (\<=1200w).  
- Strip EXIF (location data especially) on upload.  
- Enforce per-file size limit (\~15MB pre-resize) and return a clear error. Do not repeat the tynessigns.com 413 mistake: configure the upload route's body size limit explicitly and document the Vercel limit, or upload direct-to-Storage from the browser with a signed URL (preferred, bypasses the function body limit entirely).  
- Alt text field on every image block, gently required (warn on send if missing).

## Document Model & Rendering

- Posts are stored as Tiptap JSON (`body_json`), the single source of truth.  
- Two renderers, sharing one traversal:  
  - **Web renderer**: JSON \-\> HTML for the compose preview and the v1.5 hosted post page. Modern CSS allowed.  
  - **Email renderer**: JSON \-\> email-safe HTML. Table-based layout, all styles inline, max-width 600px content column, system font stack, no flexbox/grid, no external CSS, images with explicit width/height. Every block type above must have a defined email fallback (specified per block in the list). Test targets: Gmail web, Gmail iOS, Apple Mail, Outlook web.  
- One shared email shell: logo (if set), accent color on links/buttons/pull quotes, footer with sender name, physical-address placeholder (CAN-SPAM), unsubscribe link.  
- A fixture post exercising every block type lives in the repo; rendering both outputs from it is part of the test suite.

## Architecture Overview

Two surfaces:

1. **Public API \+ embed** (no auth):  
     
   - `GET /embed.js` – tiny script that renders a styled signup form into a target div on the painter's existing site  
   - `POST /api/subscribe` – accepts email, creates pending subscriber, sends double opt-in email  
   - `GET /api/confirm?token=` – confirms subscription  
   - `GET /api/unsubscribe?token=` – one-click unsubscribe (also honor List-Unsubscribe header)  
   - `POST /api/webhooks/resend` – bounce/complaint/delivery events, verify webhook signature

   

2. **Admin app** (auth required, single user):  
     
   - `/admin` – dashboard: subscriber count, recent sends  
   - `/admin/subscribers` – list, search, manual add/remove, CSV export and import  
   - `/admin/compose` – the Tiptap editor, autosaving drafts, email \+ web preview toggle, test-send-to-self, send  
   - `/admin/campaigns` – drafts and past sends with basic stats  
   - `/admin/settings` – runtime-editable settings (sender name, reply-to)

Auth: Supabase Auth, email+password, signups disabled after the first user.

## Config

Single file `newsletter.config.ts` at repo root:

```ts
export default {
  name: "Smith Sign Co. Newsletter",
  fromName: "Jane Smith",
  fromEmail: "news@smithsignco.com",   // must match verified Resend domain
  replyTo: "jane@smithsignco.com",
  accentColor: "#1a5fb4",
  logoUrl: "",                          // optional
  siteUrl: "https://smithsignco.com",   // the painter's existing site
}
```

Secrets in env vars only: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `PUBLIC_APP_URL`, `CRON_SECRET`.

## Database Schema (Supabase migration)

```sql
-- subscribers
id uuid pk default gen_random_uuid()
email text unique not null
status text not null default 'pending'  -- pending | active | unsubscribed | bounced | complained
confirm_token uuid default gen_random_uuid()
unsub_token uuid default gen_random_uuid()
created_at timestamptz default now()
confirmed_at timestamptz

-- campaigns
id uuid pk
subject text not null
body_json jsonb not null default '{}'   -- Tiptap document
status text not null default 'draft'    -- draft | queued | sending | sent | failed
created_at timestamptz default now()
updated_at timestamptz default now()    -- autosave touches this
sent_at timestamptz
recipient_count int

-- sends (one row per recipient per campaign)
id uuid pk
campaign_id uuid fk -> campaigns
subscriber_id uuid fk -> subscribers
status text not null default 'queued'   -- queued | sent | delivered | bounced | complained | failed
provider_message_id text
updated_at timestamptz default now()

-- assets
id uuid pk
storage_path text not null
width int, height int
variants jsonb                          -- { "480": path, "800": path, "1600": path }
created_at timestamptz default now()
```

RLS: enable on all tables, policies allow access only to the authenticated admin user. Public endpoints use the service role key server-side only. Storage bucket `post-images`: public read, authenticated write.

## Sending Pipeline

- "Send" on a campaign: render email HTML once, snapshot all `active` subscribers into `sends` rows with status `queued`, set campaign to `queued`.  
- A Vercel cron route (`/api/cron/send`, every minute, protected by `CRON_SECRET`) drains the queue in batches of 50-100 via Resend's batch endpoint, marking rows `sent`.  
- Per-recipient personalization is limited to the unsubscribe token substituted into the pre-rendered HTML.  
- Each email includes `List-Unsubscribe` \+ `List-Unsubscribe-Post` headers.  
- Resend webhook updates `sends` and flips subscriber status on bounce/complaint; those subscribers are never emailed again, enforced at the query level.  
- Idempotent: claim queued rows with `update ... where status='queued' ... returning` so a crashed or concurrent cron never double-sends.

## Embed

- `embed.js` renders: email input \+ subscribe button \+ success/error message, styled with the accent color, \~2kb, no dependencies.  
- Plain HTML `<form>` fallback documented for site builders that strip scripts.  
- CORS: allow the configured `siteUrl` origin (plus localhost) on `/api/subscribe`.  
- Abuse resistance: honeypot field, per-IP rate limit, double opt-in keeps junk signups `pending`.

## v1.5 (build only after v1 ships)

- Hosted web version of each sent post at `/p/[slug]` using the web renderer, so painters can link a post from Instagram. This is where the web renderer earns its keep beyond preview.  
- Simple archive page listing sent posts.

## Deploy Experience (this matters as much as the code)

- `README.md` written for a non-technical person: numbered steps covering  
  1. Create Supabase project, copy keys, run the migration (documented copy-paste into SQL editor for non-CLI users), create the storage bucket  
  2. Create Resend account, verify sending domain (explain the DNS records in plain language, this is the hardest step for users)  
  3. Click Deploy-to-Vercel button, paste env vars  
  4. Open the app, create admin account, edit config values  
  5. Paste embed snippet into their website  
- A `/setup` first-run page that checks env vars, DB tables, storage bucket, and Resend connectivity, and reports what's missing in plain English instead of stack traces.

## Build Order

1. **Scaffold**: SvelteKit \+ Tailwind \+ Supabase client, config file, env handling, migrations \+ storage bucket, RLS.  
2. **Subscribe flow**: `/api/subscribe`, double opt-in via Resend, confirm and unsubscribe endpoints, embed.js, HTML form fallback.  
3. **Editor core**: Tiptap with standard blocks (1-8), direct-to-Storage image upload with signed URLs, variant generation, autosave, drafts.  
4. **Renderers**: shared traversal, web renderer, email renderer with fallbacks for blocks 1-8, fixture post, email shell, test send.  
5. **Send pipeline**: queue snapshot, cron drain, idempotency, webhooks with signature verification, suppression.  
6. **Image-forward blocks**: gallery, before/after, photo+text split, full-bleed (blocks 9-12) in editor \+ both renderers.  
7. **Admin polish**: subscribers page with CSV import/export, campaigns list, settings, dashboard.  
8. **Setup experience**: `/setup` diagnostics, README, Deploy button, error messages that assume nothing.

## Quality Bar

- TypeScript strict, no `any` at API boundaries.  
- Every public endpoint validates input (zod) and fails with human-readable messages.  
- No email ever goes to a subscriber whose status is not `active`, enforced in the query, not the UI.  
- The email renderer output for the fixture post must look correct in Gmail web, Gmail iOS, Apple Mail, and Outlook web before v1 is called done.  
- Runs on Vercel and Supabase free tiers for a list under a few thousand subscribers.  
- License: MIT.

