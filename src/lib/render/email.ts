import config from '../../../newsletter.config';
import { escapeHtml, safeUrl } from './escape';
import { pickVariant, renderInline } from './inline';
import type { TiptapDoc, TiptapNode } from '$lib/types';

/**
 * Email renderer: Tiptap JSON -> email-safe HTML.
 * Rules: tables for layout, every style inline, 600px content column,
 * system font stack, no flexbox/grid, explicit image dimensions.
 * Per-recipient personalization is only the {{UNSUB_URL}} placeholder,
 * substituted into this pre-rendered HTML at send time.
 */

export const UNSUB_PLACEHOLDER = '{{UNSUB_URL}}';
/** Gmail clips messages bigger than ~102KB. */
export const GMAIL_CLIP_BYTES = 102 * 1024;

const OUTER = 600;
const PADDING = 32;
const INNER = OUTER - PADDING * 2; // 536

const FONT =
	"-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const TEXT = `font-family:${FONT};font-size:17px;line-height:1.6;color:#1f2937;`;

export function renderEmail(doc: TiptapDoc, subject: string, webUrl = ''): string {
	// Side padding is applied per top-level block (not on the shell cell) so
	// the full-bleed block can span the whole 600px column.
	const body = (doc.content ?? [])
		.map((node) =>
			node.type === 'fullBleedImage'
				? renderNode(node)
				: `<div style="padding:0 ${PADDING}px;">${renderNode(node)}</div>`
		)
		.join('\n');
	return emailShell(body, subject, webUrl);
}

export function renderedEmailBytes(doc: TiptapDoc, subject: string, webUrl = ''): number {
	return new TextEncoder().encode(renderEmail(doc, subject, webUrl)).length;
}

function renderNodes(nodes: TiptapNode[] | undefined): string {
	if (!nodes) return '';
	return nodes.map(renderNode).join('\n');
}

function renderNode(node: TiptapNode): string {
	const attrs = node.attrs ?? {};
	switch (node.type) {
		case 'paragraph':
			return `<p style="${TEXT}margin:0 0 16px;">${renderInline(node.content) || '&nbsp;'}</p>`;
		case 'heading': {
			const level = attrs.level === 3 ? 3 : 2;
			const size = level === 2 ? 24 : 20;
			return `<h${level} style="font-family:${FONT};font-size:${size}px;line-height:1.3;color:#111827;margin:28px 0 12px;">${renderInline(node.content)}</h${level}>`;
		}
		case 'blockquote':
			return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;"><tr><td width="3" style="background-color:#d1d5db;font-size:0;line-height:0;">&nbsp;</td><td width="16" style="font-size:0;line-height:0;">&nbsp;</td><td style="${TEXT}color:#4b5563;">${renderNodes(node.content).replace(/margin:0 0 16px;/g, 'margin:0 0 8px;')}</td></tr></table>`;
		case 'pullQuote':
			return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td align="center" style="font-family:${FONT};font-size:24px;line-height:1.35;font-weight:600;color:${config.accentColor};padding:8px 16px;">${renderInline(node.content)}</td></tr></table>`;
		case 'bulletList':
			return `<ul style="${TEXT}margin:0 0 16px;padding-left:24px;">${renderNodes(node.content)}</ul>`;
		case 'orderedList':
			return `<ol style="${TEXT}margin:0 0 16px;padding-left:24px;">${renderNodes(node.content)}</ol>`;
		case 'listItem': {
			// Unwrap single paragraphs inside list items to avoid double margins.
			const inner = (node.content ?? [])
				.map((child) =>
					child.type === 'paragraph' ? renderInline(child.content) : renderNode(child)
				)
				.join('<br>');
			return `<li style="margin:0 0 6px;">${inner}</li>`;
		}
		case 'horizontalRule':
			return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr><td align="center"><table role="presentation" width="60%" cellpadding="0" cellspacing="0"><tr><td style="border-top:1px solid #d1d5db;font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr></table>`;
		case 'postImage':
			return renderImage(attrs);
		case 'buttonBlock': {
			const href = safeUrl(String(attrs.href ?? ''));
			const label = escapeHtml(String(attrs.label ?? 'Button'));
			if (!href) return '';
			return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td align="center"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:6px;background-color:${config.accentColor};"><a href="${href}" style="display:inline-block;padding:12px 28px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;">${label}</a></td></tr></table></td></tr></table>`;
		}
		case 'embedBlock': {
			const url = safeUrl(String(attrs.url ?? ''));
			if (!url) return '';
			const title = escapeHtml(String(attrs.title ?? attrs.url));
			const thumb = safeUrl(String(attrs.thumbnail ?? ''));
			const thumbCell = thumb
				? `<td width="120" valign="top" style="padding:12px 0 12px 12px;"><a href="${url}"><img src="${thumb}" width="120" alt="" style="display:block;width:120px;height:auto;border:0;border-radius:4px;"></a></td>`
				: '';
			return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;border:1px solid #e5e7eb;border-radius:8px;"><tr>${thumbCell}<td valign="middle" style="padding:12px;"><a href="${url}" style="font-family:${FONT};font-size:16px;font-weight:600;color:#111827;text-decoration:none;">${title}</a><br><a href="${url}" style="font-family:${FONT};font-size:13px;color:${config.accentColor};text-decoration:underline;">Watch / view &rarr;</a></td></tr></table>`;
		}
		case 'gallery': {
			const images = (attrs.images ?? []) as EmailImageRef[];
			if (images.length === 0) return '';
			const caption = String(attrs.caption ?? '');
			// Fluid-hybrid 2-up: inline-block cells sit side by side where
			// supported and stack automatically on narrow clients.
			const half = Math.floor((INNER - 8) / 2);
			const cells = images
				.map((image) => {
					const src = safeUrl(pickVariant(image.variants, image.src, 480));
					if (!src) return '';
					return `<div style="display:inline-block;width:100%;max-width:${half}px;vertical-align:top;padding:4px 0;"><img src="${src}" alt="${escapeHtml(image.alt ?? '')}" width="${half}" style="display:block;width:100%;max-width:${half}px;height:auto;border:0;border-radius:4px;"></div>`;
				})
				.join(' ');
			const captionHtml = caption
				? `<p style="font-family:${FONT};font-size:13px;color:#6b7280;text-align:center;margin:8px 0 0;">${escapeHtml(caption)}</p>`
				: '';
			return `<div style="text-align:center;font-size:0;margin:8px 0 20px;">${cells}</div>${captionHtml}`;
		}
		case 'beforeAfter': {
			const half = Math.floor((INNER - 8) / 2);
			const cells = (['before', 'after'] as const)
				.map((slot) => {
					const image = attrs[slot] as EmailImageRef | null;
					if (!image) return '';
					const label = escapeHtml(String(attrs[`${slot}Label`] ?? ''));
					const src = safeUrl(pickVariant(image.variants, image.src, 480));
					return `<div style="display:inline-block;width:100%;max-width:${half}px;vertical-align:top;padding:4px 0;"><img src="${src}" alt="${escapeHtml(image.alt ?? '')}" width="${half}" style="display:block;width:100%;max-width:${half}px;height:auto;border:0;border-radius:4px;"><p style="font-family:${FONT};font-size:12px;font-weight:600;letter-spacing:0.05em;text-transform:uppercase;color:#374151;text-align:center;margin:6px 0 0;">${label}</p></div>`;
				})
				.join(' ');
			return cells ? `<div style="text-align:center;font-size:0;margin:8px 0 20px;">${cells}</div>` : '';
		}
		case 'photoText': {
			const image = attrs.image as EmailImageRef | null;
			const side = attrs.side === 'right' ? 'right' : 'left';
			const imgWidth = 200;
			const textWidth = INNER - imgWidth - 16;
			const media = image
				? `<div style="display:inline-block;width:100%;max-width:${imgWidth}px;vertical-align:top;padding:4px 0;"><img src="${safeUrl(pickVariant(image.variants, image.src, 480))}" alt="${escapeHtml(image.alt ?? '')}" width="${imgWidth}" style="display:block;width:100%;max-width:${imgWidth}px;height:auto;border:0;border-radius:4px;"></div>`
				: '';
			const text = `<div style="display:inline-block;width:100%;max-width:${textWidth}px;vertical-align:top;padding:4px 0;"><span style="${TEXT}">${renderInline(node.content)}</span></div>`;
			const parts = side === 'right' ? [text, media] : [media, text];
			return `<div style="font-size:0;margin:8px 0 20px;">${parts.join(' ')}</div>`;
		}
		case 'fullBleedImage': {
			const image = attrs.image as EmailImageRef | null;
			if (!image) return '';
			const src = safeUrl(pickVariant(image.variants, image.src, 1200));
			if (!src) return '';
			return `<img src="${src}" alt="${escapeHtml(image.alt ?? '')}" width="${OUTER}" style="display:block;width:100%;max-width:${OUTER}px;height:auto;border:0;margin:8px 0;">`;
		}
		default:
			return renderNodes(node.content);
	}
}

interface EmailImageRef {
	src: string;
	variants: Record<string, string> | null;
	alt?: string;
}

function renderImage(attrs: Record<string, unknown>): string {
	const wide = attrs.size === 'wide';
	const displayWidth = wide ? OUTER : INNER;
	const src = safeUrl(
		pickVariant(attrs.variants as Record<string, string> | null, String(attrs.src ?? ''), 800)
	);
	if (!src) return '';
	const alt = escapeHtml(String(attrs.alt ?? ''));
	const caption = String(attrs.caption ?? '');
	const href = safeUrl(String(attrs.href ?? ''));
	const w = Number(attrs.width) || displayWidth;
	const h = Number(attrs.height) || 0;
	const scaledHeight = h ? Math.round((displayWidth / w) * h) : 0;
	let img = `<img src="${src}" alt="${alt}" width="${displayWidth}"${scaledHeight ? ` height="${scaledHeight}"` : ''} style="display:block;width:100%;max-width:${displayWidth}px;height:auto;border:0;border-radius:4px;">`;
	if (href) img = `<a href="${href}">${img}</a>`;
	const captionHtml = caption
		? `<tr><td align="center" style="font-family:${FONT};font-size:13px;color:#6b7280;padding-top:8px;">${escapeHtml(caption)}</td></tr>`
		: '';
	// Wide images escape the side padding using negative-margin-free layout:
	// the shell renders content in a padded cell, so "wide" here means the
	// full 600px column via a nested table pulled to the outer width.
	return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;"><tr><td align="center">${img}</td></tr>${captionHtml}</table>`;
}

/**
 * Shared shell: logo, accent-colored content, footer with sender name,
 * physical address (CAN-SPAM) and unsubscribe link. When webUrl is given
 * (the post's public archive page) a "View in browser" link sits above the
 * card.
 */
export function emailShell(bodyHtml: string, subject: string, webUrl = ''): string {
	const webHref = safeUrl(webUrl);
	const viewInBrowser = webHref
		? `<table role="presentation" width="${OUTER}" cellpadding="0" cellspacing="0" style="width:100%;max-width:${OUTER}px;"><tr><td align="center" style="padding:0 16px 12px;font-family:${FONT};font-size:12px;line-height:1.6;color:#9ca3af;"><a href="${webHref}" style="color:#9ca3af;text-decoration:underline;">View in browser</a></td></tr></table>`
		: '';
	const logo = config.logoUrl
		? `<tr><td align="center" style="padding:24px ${PADDING}px 0;"><a href="${safeUrl(config.siteUrl)}"><img src="${safeUrl(config.logoUrl)}" alt="${escapeHtml(config.name)}" height="48" style="display:block;height:48px;width:auto;border:0;"></a></td></tr>`
		: '';
	return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f5;">
	<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(subject)}</div>
	<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f5;">
		<tr><td align="center" style="padding:16px;">
			${viewInBrowser}
			<table role="presentation" width="${OUTER}" cellpadding="0" cellspacing="0" style="width:100%;max-width:${OUTER}px;background-color:#ffffff;border-radius:8px;">
				${logo}
				<tr><td style="padding:32px 0;">
${bodyHtml}
				</td></tr>
			</table>
			<table role="presentation" width="${OUTER}" cellpadding="0" cellspacing="0" style="width:100%;max-width:${OUTER}px;">
				<tr><td align="center" style="padding:24px 16px;font-family:${FONT};font-size:12px;line-height:1.6;color:#9ca3af;">
					${escapeHtml(config.name)} &middot; ${escapeHtml(config.fromName)}<br>
					${escapeHtml(config.physicalAddress)}<br>
					<a href="${UNSUB_PLACEHOLDER}" style="color:#9ca3af;text-decoration:underline;">Unsubscribe</a>
					&nbsp;&middot;&nbsp;
					<a href="${safeUrl(config.siteUrl)}" style="color:#9ca3af;text-decoration:underline;">${escapeHtml(new URL(config.siteUrl).hostname)}</a>
				</td></tr>
			</table>
		</td></tr>
	</table>
</body>
</html>`;
}
