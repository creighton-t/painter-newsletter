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

After submitting, visitors land on a "check your email" page hosted by your
newsletter app, then return to your site via a link.

The hidden `website` field is a spam trap — leave it in.

## Notes

- Subscriptions are double opt-in: nobody is added to your list until they
  click the link in the confirmation email.
- The form only accepts requests from the `siteUrl` configured in
  `newsletter.config.ts` (and localhost for testing).
