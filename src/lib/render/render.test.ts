import { describe, expect, it } from 'vitest';
import config from '../../../newsletter.config';
import { escapeHtml } from './escape';
import { fixturePost } from './fixture';
import { GMAIL_CLIP_BYTES, renderEmail, renderedEmailBytes, UNSUB_PLACEHOLDER } from './email';
import { renderWeb } from './web';
import { excerpt, firstImage, postSlug, slugIdFragment } from '$lib/archive';

describe('web renderer', () => {
	const html = renderWeb(fixturePost);

	it('renders every fixture block', () => {
		expect(html).toContain('<h2>');
		expect(html).toContain('<h3>');
		expect(html).toContain('<strong>bold</strong>');
		expect(html).toContain('<em>italic</em>');
		expect(html).toContain('<s>struck</s>');
		expect(html).toContain('href="https://example.com"');
		expect(html).toContain('<figure');
		expect(html).toContain('Gold leaf on glass');
		expect(html).toContain('data-pull-quote');
		expect(html).toContain('<ul>');
		expect(html).toContain('<ol>');
		expect(html).toContain('<hr>');
		expect(html).toContain('Book a project');
		expect(html).toContain('youtube-nocookie.com/embed/dQw4w9WgXcQ');
	});

	it('renders the image-forward blocks', () => {
		expect(html).toContain('Three stages of the same window.');
		expect(html).toContain('Before');
		expect(html).toContain('After');
		expect(html).toContain('The photo sits beside this text');
		expect(html).toContain('Finished storefront, edge to edge');
	});

	it('escapes user text', () => {
		expect(html).toContain('&amp; &lt;angles&gt;');
		expect(html).not.toContain('<angles>');
	});
});

describe('email renderer', () => {
	const html = renderEmail(fixturePost, 'Test subject & more');

	it('renders every fixture block with email-safe markup', () => {
		expect(html).toContain('Heading two');
		expect(html).toContain('Heading three');
		expect(html).toContain('<strong>bold</strong>');
		expect(html).toContain('Gold leaf on glass');
		expect(html).toContain('Paint what the wall wants.');
		expect(html).toContain('Book a project');
		expect(html).toContain('hqdefault.jpg');
	});

	it('renders image-forward blocks with fluid-hybrid fallbacks', () => {
		expect(html).toContain('Three stages of the same window.');
		// 2-up cells: inline-block, so they stack on narrow clients
		expect(html).toContain('display:inline-block');
		expect(html).toContain('The photo sits beside this text');
		// gallery/pair/photo cells use the 480w variant
		expect(html).toContain('placehold.co/480x300');
		// full-bleed spans the whole 600px column
		expect(html).toMatch(/alt="Finished storefront, edge to edge" width="600"/);
	});

	it('uses tables and no modern CSS', () => {
		expect(html).toContain('role="presentation"');
		expect(html).not.toMatch(/display:\s*(flex|grid)/);
		expect(html).not.toContain('<link');
		expect(html).not.toContain('class=');
	});

	it('uses <=800w image variants for normal images', () => {
		expect(html).toContain('placehold.co/800x500');
		expect(html).not.toContain('placehold.co/1600x1000');
	});

	it('includes the shell: footer, address, unsubscribe placeholder', () => {
		expect(html).toContain(UNSUB_PLACEHOLDER);
		expect(html).toContain('Unsubscribe');
		// physical address from config (CAN-SPAM)
		expect(html).toContain(escapeHtml(config.physicalAddress));
	});

	it('escapes the subject', () => {
		expect(html).toContain('Test subject &amp; more');
	});

	it('keeps the fixture comfortably under the Gmail clip threshold', () => {
		expect(renderedEmailBytes(fixturePost, 'Test subject')).toBeLessThan(GMAIL_CLIP_BYTES / 2);
	});

	it('substitutes per-recipient unsubscribe URLs cleanly', () => {
		const personalized = html.replaceAll(UNSUB_PLACEHOLDER, 'https://app.example/api/unsubscribe?token=abc');
		expect(personalized).toContain('https://app.example/api/unsubscribe?token=abc');
		expect(personalized).not.toContain(UNSUB_PLACEHOLDER);
	});
});

describe('view in browser link', () => {
	it('is absent unless a web URL is passed', () => {
		expect(renderEmail(fixturePost, 'Subject')).not.toContain('View in browser');
	});

	it('links to the post page above the card', () => {
		const html = renderEmail(fixturePost, 'Subject', 'https://app.example/p/subject-1a2b3c4d');
		expect(html).toContain('<a href="https://app.example/p/subject-1a2b3c4d"');
		expect(html).toContain('View in browser');
		expect(html.indexOf('View in browser')).toBeLessThan(html.indexOf('Heading two'));
	});
});

describe('archive helpers', () => {
	const id = '1A2B3C4D-aaaa-4bbb-8ccc-dddddddddddd';

	it('builds a slug from the subject plus an id fragment', () => {
		expect(postSlug({ id, subject: 'Spring Open House — don’t miss it!' })).toBe(
			'spring-open-house-dont-miss-it-1a2b3c4d'
		);
		expect(postSlug({ id, subject: '' })).toBe('1a2b3c4d');
		expect(postSlug({ id, subject: 'Café señor' })).toBe('cafe-senor-1a2b3c4d');
	});

	it('recovers the id fragment from any slug ending in it', () => {
		expect(slugIdFragment('spring-open-house-1a2b3c4d')).toBe('1a2b3c4d');
		expect(slugIdFragment('1a2b3c4d')).toBe('1a2b3c4d');
		expect(slugIdFragment('old-words-1A2B3C4D')).toBe('1a2b3c4d');
		expect(slugIdFragment('spring-open-house')).toBeNull();
		expect(slugIdFragment('x1a2b3c4d')).toBeNull();
		expect(slugIdFragment('')).toBeNull();
	});

	it('keeps long subjects to a tidy length', () => {
		const slug = postSlug({ id, subject: 'word '.repeat(40) });
		expect(slug.length).toBeLessThanOrEqual(69);
		expect(slug).not.toContain('--');
	});

	it('makes a plain-text excerpt and finds the first image', () => {
		const text = excerpt(fixturePost, 80);
		expect(text.length).toBeLessThanOrEqual(81);
		expect(text).toContain('Plain, bold, italic');
		expect(text).not.toContain('<strong>');
		expect(firstImage(fixturePost)).toMatch(/^https:\/\//);
		expect(excerpt({ type: 'doc' })).toBe('');
		expect(firstImage({ type: 'doc' })).toBe('');
	});
});
