import { appUrl } from '$lib/server/env';
import config from '../../../newsletter.config';
import type { RequestHandler } from './$types';

/**
 * Tiny dependency-free signup form. The painter drops
 *   <div id="newsletter-signup"></div>
 *   <script src="https://their-app.vercel.app/embed.js" defer></script>
 * into their existing site.
 */
export const GET: RequestHandler = () => {
	const js = `(function () {
	var API = ${JSON.stringify(appUrl())};
	var ACCENT = ${JSON.stringify(config.accentColor)};
	var NAME = ${JSON.stringify(config.name)};

	function init() {
		var mount = document.querySelector('[data-newsletter-signup]') || document.getElementById('newsletter-signup');
		if (!mount || mount.dataset.nlReady) return;
		mount.dataset.nlReady = '1';

		var form = document.createElement('form');
		form.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;max-width:420px;font-family:inherit';
		form.innerHTML =
			'<label style="position:absolute;left:-9999px" aria-hidden="true">Leave this empty' +
			'<input type="text" name="website" tabindex="-1" autocomplete="off"></label>' +
			'<input type="email" name="email" required placeholder="you@example.com" aria-label="Email address"' +
			' style="flex:1 1 200px;padding:10px 12px;border:1px solid #ccc;border-radius:6px;font-size:16px;font-family:inherit">' +
			'<button type="submit" style="padding:10px 18px;border:0;border-radius:6px;background:' + ACCENT +
			';color:#fff;font-size:16px;font-weight:600;cursor:pointer;font-family:inherit">Subscribe</button>' +
			'<p data-nl-msg role="status" style="flex-basis:100%;margin:4px 0 0;font-size:14px;min-height:1.2em"></p>';

		var msg = form.querySelector('[data-nl-msg]');
		var button = form.querySelector('button');
		// Set after the first press; sending it back with a second press is
		// what gets the confirmation email sent.
		var check = '';
		var LABEL = button.textContent;

		// A different address starts over.
		form.email.addEventListener('input', function () {
			if (!check) return;
			check = '';
			button.textContent = LABEL;
			msg.textContent = '';
		});

		form.addEventListener('submit', function (e) {
			e.preventDefault();
			var email = form.email.value.trim();
			if (!email) return;
			button.disabled = true;
			button.style.opacity = '0.6';
			msg.style.color = 'inherit';
			msg.textContent = 'One moment…';
			fetch(API + '/api/subscribe', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email: email, website: form.website.value, check: check || undefined })
			})
				.then(function (res) { return res.json().catch(function () { return {}; }).then(function (body) { return { res: res, body: body }; }); })
				.then(function (r) {
					if (r.body.step === 'check') {
						check = r.body.check;
						button.textContent = 'Send my confirmation email';
						msg.textContent = 'One more step: press the button to get your confirmation email.';
						return;
					}
					check = '';
					button.textContent = LABEL;
					if (r.res.ok) {
						form.email.value = '';
						msg.style.color = 'green';
						msg.textContent = r.body.message || 'Check your inbox to confirm.';
					} else {
						msg.style.color = '#b00020';
						msg.textContent = r.body.message || 'Something went wrong. Please try again.';
					}
				})
				.catch(function () {
					msg.style.color = '#b00020';
					msg.textContent = 'Something went wrong. Please try again.';
				})
				.finally(function () {
					button.disabled = false;
					button.style.opacity = '1';
				});
		});

		mount.appendChild(form);
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
})();
`;
	return new Response(js, {
		headers: {
			'content-type': 'application/javascript; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
};
