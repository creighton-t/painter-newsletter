# Adding the signup form to your website

## Option 1: The script (recommended)

Paste this where you want the form to appear, replacing `YOUR-APP-URL` with your
deployed newsletter URL (e.g. `https://your-newsletter.vercel.app`):

```html
<div id="newsletter-signup"></div>
<script src="https://YOUR-APP-URL/embed.js" defer></script>
```

That's it. The form matches your accent color from `newsletter.config.ts`,
handles success and error messages inline, and weighs about 2&nbsp;KB.

You can also mark any element with `data-newsletter-signup` instead of using
the `id`.

## Option 2: Plain HTML form (no JavaScript)

Some site builders strip `<script>` tags. This works anywhere HTML does:

```html
<form action="https://YOUR-APP-URL/api/subscribe" method="POST">
  <input type="text" name="website" style="display:none" tabindex="-1" autocomplete="off">
  <input type="email" name="email" required placeholder="you@example.com">
  <button type="submit">Subscribe</button>
</form>
```

After submitting, visitors land on a "one more step" page hosted by your
newsletter app, press the button there, and then return to your site via a
link.

The hidden `website` field is a spam trap — leave it in.

## Notes

- Signing up takes two button presses. The first one only checks the address;
  the second one sends the confirmation email. That keeps spam scripts, which
  fill in a form once and leave, from using your form to email strangers.
- An address gets at most one confirmation email a day.
- Subscriptions are double opt-in: nobody is added to your list until they
  open the link in the confirmation email and press the button on that page.
  Opening the link alone isn't enough, because mail scanners do that too.
- You get an email (at your `replyTo` address) each time someone confirms.
- Writing your own form? `POST /api/subscribe` with `{ email }` answers `428`
  and a `check` value. Send `{ email, check }` on a second press, at least a
  second later.
- The form only accepts requests from the `siteUrl` configured in
  `newsletter.config.ts` (and localhost for testing).
