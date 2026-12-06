import { describe, expect, it } from 'vitest';
import config from '../../../newsletter.config';
import { allowedOrigin } from './cors';

describe('signup CORS', () => {
	const site = new URL(config.siteUrl);
	const bare = site.hostname.replace(/^www\./, '');

	it('allows the configured site with and without www', () => {
		expect(allowedOrigin(`${site.protocol}//${bare}`)).toBe(`${site.protocol}//${bare}`);
		expect(allowedOrigin(`${site.protocol}//www.${bare}`)).toBe(`${site.protocol}//www.${bare}`);
	});

	it('allows localhost for development', () => {
		expect(allowedOrigin('http://localhost:5173')).toBe('http://localhost:5173');
	});

	it('rejects other sites, lookalikes, and other subdomains', () => {
		expect(allowedOrigin('https://example.com')).toBeNull();
		expect(allowedOrigin(`https://${bare}.evil.com`)).toBeNull();
		expect(allowedOrigin(`https://evil-${bare}`)).toBeNull();
		expect(allowedOrigin(`https://shop.${bare}`)).toBeNull();
		expect(allowedOrigin(`http://www.${bare}`)).toBe(site.protocol === 'http:' ? `http://www.${bare}` : null);
		expect(allowedOrigin(null)).toBeNull();
		expect(allowedOrigin('not a url')).toBeNull();
	});
});
