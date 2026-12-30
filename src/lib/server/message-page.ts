import config from '../../../newsletter.config';
import { escapeHtml } from './transactional-emails';

export interface PageAction {
	/** Where the button posts to. */
	url: string;
	label: string;
	/** Sent along as hidden form fields. */
	fields: Record<string, string>;
}

/**
 * Tiny standalone HTML page for links clicked from emails
 * (confirm, unsubscribe). No app chrome, no JS. With an action, the page
 * asks for a button press: mail scanners open links but don't press buttons.
 */
export function messagePage(title: string, body: string, status = 200, action?: PageAction): Response {
	const form = action
		? `<form method="POST" action="${escapeHtml(action.url)}">
${Object.entries(action.fields)
	.map(([name, value]) => `		<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}">`)
	.join('\n')}
		<button type="submit">${escapeHtml(action.label)}</button>
	</form>`
		: '';
	const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)} — ${escapeHtml(config.name)}</title>
<style>
	body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
		background: #f6f6f6; color: #222; margin: 0; display: grid; place-items: center; min-height: 100vh; }
	main { background: #fff; border-radius: 8px; padding: 40px; max-width: 420px; margin: 16px; text-align: center; }
	h1 { font-size: 22px; margin: 0 0 12px; }
	p { margin: 0 0 8px; line-height: 1.5; }
	a { color: ${config.accentColor}; }
	form { margin: 24px 0; }
	button { padding: 12px 24px; border: 0; border-radius: 6px; background: ${config.accentColor}; color: #fff;
		font: inherit; font-weight: 600; cursor: pointer; }
</style>
</head>
<body>
<main>
	<h1>${escapeHtml(title)}</h1>
	<p>${body}</p>
	${form}
	<p><a href="${escapeHtml(config.siteUrl)}">Back to ${escapeHtml(new URL(config.siteUrl).hostname)}</a></p>
</main>
</body>
</html>`;
	return new Response(html, {
		status,
		headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }
	});
}
