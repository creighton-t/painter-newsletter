import config from '../../../newsletter.config';

/**
 * Only the painter's own site (from newsletter.config.ts) and localhost may
 * call /api/subscribe from the browser.
 */
export function allowedOrigin(origin: string | null): string | null {
	if (!origin) return null;
	try {
		const url = new URL(origin);
		const site = new URL(config.siteUrl);
		if (url.origin === site.origin) return origin;
		if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return origin;
	} catch {
		return null;
	}
	return null;
}

export function corsHeaders(origin: string | null): Record<string, string> {
	const allowed = allowedOrigin(origin);
	if (!allowed) return {};
	return {
		'Access-Control-Allow-Origin': allowed,
		'Access-Control-Allow-Methods': 'POST, OPTIONS',
		'Access-Control-Allow-Headers': 'Content-Type',
		Vary: 'Origin'
	};
}
