# Painter Newsletter

A newsletter you own. Collect subscribers on your existing website, write
visually rich posts (galleries, before/after pairs, full-bleed photos), and
send them as email — all running on **your own** free accounts. No monthly
fee, no platform between you and your list.

You need three free accounts (all have generous free tiers):

| Account | What it does | Sign up |
|---|---|---|
| **Supabase** | Stores your subscribers, posts, and photos | [supabase.com](https://supabase.com) |
| **Resend** | Delivers the emails | [resend.com](https://resend.com) |
| **Vercel** | Hosts the app itself | [vercel.com](https://vercel.com) |

Setting up takes 30–60 minutes. You never need a terminal. If you get stuck,
open the **`/setup`** page of your deployed app — it checks every connection
and tells you in plain English what's missing.

---

## Step 1 — Create the Supabase project (your database)

1. Sign up at [supabase.com](https://supabase.com) and click **New project**.
   Name it anything (e.g. `my-newsletter`), choose a strong database password
   (you won't need it again, but save it), pick the region closest to you.
2. When the project finishes creating, go to **Project Settings → API** and
   keep this tab open. You'll copy three values later:
   - **Project URL** (looks like `https://abcdefgh.supabase.co`)
   - **anon public** key
   - **service_role** key (click "Reveal" — treat this like a password)
3. Set up the database: click **SQL Editor** in the left sidebar → **New
   query**. Open the file
   [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)
   from this repository, copy **everything** in it, paste it into the query
   box, and click **Run**. It should say "Success".
4. Do the same with
   [`supabase/migrations/0002_send_pipeline.sql`](supabase/migrations/0002_send_pipeline.sql).
5. That's it — the tables and the photo storage bucket now exist.

## Step 2 — Set up Resend (email delivery)

1. Sign up at [resend.com](https://resend.com).
2. **Verify your domain** — this is the only fiddly step, and it's required
   so your emails come from `you@yourdomain.com` and don't land in spam:
   - In Resend, go to **Domains → Add domain** and enter the domain you send
     from (e.g. `smithsignco.com`).
   - Resend shows you a few **DNS records** (rows of text with names like
     `resend._domainkey`). These prove to Gmail & co. that you're really you.
   - Log in to wherever you bought your domain (GoDaddy, Squarespace,
     Namecheap, Cloudflare…), find **DNS settings**, and add each record
     exactly as Resend shows it: pick the record **Type** (TXT or MX), paste
     the **Name** and the **Value**. Ask your website person if you have one
     — this takes them five minutes.
   - Back in Resend, click **Verify**. It can take up to an hour for DNS
     changes to be noticed; keep clicking Verify.
3. Go to **API Keys → Create API key**, choose **Full access**, and copy the
   key (starts with `re_`). You'll paste it into Vercel in step 3.

## Step 3 — Deploy to Vercel (the app itself)

1. Click the button:

   [![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FYOUR-GITHUB-USER%2Fpainter-newsletter&env=SUPABASE_URL,SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY,RESEND_API_KEY,RESEND_WEBHOOK_SECRET,PUBLIC_APP_URL,CRON_SECRET)

   (Maintainers: replace `YOUR-GITHUB-USER` after forking/publishing.)

2. Vercel copies the project into your own GitHub account and asks for the
   **environment variables** — the secret values that connect everything:

   | Variable | Where to get it |
   |---|---|
   | `SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
   | `SUPABASE_ANON_KEY` | Same page → anon public key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Same page → service_role key |
   | `RESEND_API_KEY` | Resend → API Keys (from step 2) |
   | `RESEND_WEBHOOK_SECRET` | Put `pending` for now — you'll replace it in step 5 |
   | `PUBLIC_APP_URL` | Put `pending` for now — you'll replace it right after deploying |
   | `CRON_SECRET` | Make up a long random password (30+ characters) |

3. Click **Deploy**. When it finishes, Vercel shows your app's address, like
   `https://my-newsletter.vercel.app`.
4. In Vercel → your project → **Settings → Environment Variables**, change
   `PUBLIC_APP_URL` to that exact address (no trailing slash), then go to
   **Deployments** and click **Redeploy** so it takes effect.

## Step 4 — First run

1. Open `https://YOUR-APP.vercel.app/setup`. Every row should be green except
   possibly the webhook (next step). Follow the "How to fix" notes if not.
2. On that same page, **create your admin account** (email + password).
   Only the first account can ever be created, so do this now.
3. Edit your details: in your copy of the code on GitHub, open
   [`newsletter.config.ts`](newsletter.config.ts) (GitHub lets you edit a file
   in the browser with the pencil icon), change the name, sending address,
   colors, your website URL, and your **mailing address** (required by
   anti-spam law — a PO box is fine), and commit. Vercel redeploys
   automatically.

## Step 5 — Bounce handling (webhook)

So the app can stop sending to dead addresses automatically:

1. In Resend go to **Webhooks → Add webhook**.
2. Endpoint URL: `https://YOUR-APP.vercel.app/api/webhooks/resend`
3. Tick the events **email.delivered**, **email.bounced**, **email.complained**.
4. After saving, copy the **Signing secret** (starts with `whsec_`), paste it
   into the `RESEND_WEBHOOK_SECRET` variable in Vercel, and redeploy.

## Step 6 — Put the signup form on your website

Paste this into your site wherever you want the form (replace the address):

```html
<div id="newsletter-signup"></div>
<script src="https://YOUR-APP.vercel.app/embed.js" defer></script>
```

If your site builder strips scripts, there's a plain-HTML version in
[`docs/embed.md`](docs/embed.md). Signups are double opt-in: people confirm
by email before they're ever on your list, and you get an email when they do.

## Writing and sending

- Go to `https://YOUR-APP.vercel.app/admin` → **New post**.
- Type `/` for blocks: photos, galleries, before/after pairs, photo+text,
  full-bleed images, buttons, quotes, embeds. Paste or drag images straight
  in — they're resized automatically so emails stay fast.
- Use **Email preview** and **Send test to me** before the real thing.
- **Send** queues the email to every active subscriber. Sending happens in
  batches; on Vercel's free plan the background job that drains big queues
  runs infrequently, so very large sends may take a while to finish (the
  first batches go out immediately). On the Pro plan the queue drains every
  minute.

## Past issues on the web (the archive)

Every post you send also gets its own web page, and all of them are listed
at `https://YOUR-APP.vercel.app/archive` — handy for linking a post from
Instagram or your website, and for letting people read before they subscribe.

- Each email has a **View in browser** link at the top that opens its page.
- In **Admin → Campaigns**, **View** opens a post's page and **Hide from
  archive** takes it off the list (for a subscribers-only offer, say). A
  hidden post's link still works for the people who got the email; it just
  isn't listed and search engines are told to skip it.
- Drafts are never public. The link in a **Send test to me** email opens a
  preview only while you're logged in to the admin in that browser.
- Don't want any of this? Set `publicArchive: false` in
  `newsletter.config.ts`.

## Everyday questions

- **Someone wants off the list** — every email has an unsubscribe link, and
  one-click unsubscribe works in Gmail/Apple Mail. You can also remove people
  in **Admin → Subscribers**.
- **Moving from Substack?** Export your subscriber CSV there and import it in
  **Admin → Subscribers**. Only import people who already agreed to get your
  emails.
- **Bounced/complained addresses** are suppressed forever, automatically.
- **Something's broken?** Open `/setup` first.

## For developers

SvelteKit (Svelte 5) + Tiptap 2 + Supabase + Resend + Tailwind 4, TypeScript
strict. Posts are stored as Tiptap JSON and rendered twice: modern HTML for
the web, table-based inline-styled HTML for email (fixture + tests:
`npm test`). See [PLAN.md](PLAN.md) for the full design and
[PROGRESS.md](PROGRESS.md) for build status.

```bash
npm install
cp .env.example .env   # fill in your values
npm run dev
```

## License

[MIT](LICENSE)
