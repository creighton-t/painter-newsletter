import config from '../../../newsletter.config';

const bareHost = (hostname: string) => hostname.replace(/^www\./, '');

/**
 * Only the painter's own site (from newsletter.config.ts) and localhost may
 * call /api/subscribe from the browser. The www and non-www forms of the
 * site both count, since most sites redirect one to the other.
 */
export function allowedOrigin(origin: string | null): string | null {
	if (!origin) return null;
	try {
		const url = new URL(origin);
		const site = new URL(config.siteUrl);
		if (
			url.protocol === site.protocol &&
			url.port === site.port &&
			bareHost(url.hostname) === bareHost(site.hostname)
		) {
			return origin;
		}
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
