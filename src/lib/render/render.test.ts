import { describe, expect, it } from 'vitest';
import config from '../../../newsletter.config';
import { escapeHtml } from './escape';
import { fixturePost } from './fixture';
import { GMAIL_CLIP_BYTES, renderEmail, renderedEmailBytes, UNSUB_PLACEHOLDER } from './email';
import { renderWeb } from './web';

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
