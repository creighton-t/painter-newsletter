import config from '../../../newsletter.config';
import { escapeHtml, safeUrl } from './escape';
import { pickVariant, renderInline } from './inline';
import { embedSrc } from '$lib/editor/extensions/embed-block';
import type { TiptapDoc, TiptapNode } from '$lib/types';

/**
 * Web renderer: Tiptap JSON -> modern HTML for the compose preview and the
 * v1.5 hosted post page. Wrap the output in an element with class `nl-prose`
 * and `--accent` set for the shared typography in app.css.
 */
export function renderWeb(doc: TiptapDoc): string {
	return renderNodes(doc.content);
}

function renderNodes(nodes: TiptapNode[] | undefined): string {
	if (!nodes) return '';
	return nodes.map(renderNode).join('\n');
}

function renderNode(node: TiptapNode): string {
	const attrs = node.attrs ?? {};
	switch (node.type) {
		case 'paragraph':
			return `<p>${renderInline(node.content) || '&nbsp;'}</p>`;
		case 'heading': {
			const level = attrs.level === 3 ? 3 : 2;
			return `<h${level}>${renderInline(node.content)}</h${level}>`;
		}
		case 'blockquote':
			return `<blockquote>${renderNodes(node.content)}</blockquote>`;
		case 'pullQuote':
			return `<blockquote data-pull-quote style="border:0;text-align:center;font-size:1.5em;font-weight:600;line-height:1.35;color:${config.accentColor};margin:1.5em 0;">${renderInline(node.content)}</blockquote>`;
		case 'bulletList':
			return `<ul>${renderNodes(node.content)}</ul>`;
		case 'orderedList':
			return `<ol>${renderNodes(node.content)}</ol>`;
		case 'listItem':
			return `<li>${renderNodes(node.content)}</li>`;
		case 'horizontalRule':
			return '<hr>';
		case 'postImage': {
			const src = pickVariant(
				attrs.variants as Record<string, string> | null,
				String(attrs.src ?? ''),
				attrs.size === 'wide' ? 1600 : 800
			);
			if (!src) return '';
			const alt = escapeHtml(String(attrs.alt ?? ''));
			const caption = String(attrs.caption ?? '');
			const href = safeUrl(String(attrs.href ?? ''));
			const wide = attrs.size === 'wide';
			let img = `<img src="${safeUrl(src)}" alt="${alt}" loading="lazy" style="width:100%;height:auto;border-radius:4px;">`;
			if (href) img = `<a href="${href}">${img}</a>`;
			return `<figure style="margin:1.5em ${wide ? '-10%' : '0'};">${img}${
				caption ? `<figcaption style="text-align:center;font-size:0.85em;color:#6b7280;margin-top:0.5em;">${escapeHtml(caption)}</figcaption>` : ''
			}</figure>`;
		}
		case 'buttonBlock': {
			const href = safeUrl(String(attrs.href ?? ''));
			const label = escapeHtml(String(attrs.label ?? 'Button'));
			if (!href) return '';
			return `<p style="text-align:center;margin:1.5em 0;"><a href="${href}" style="display:inline-block;background-color:${config.accentColor};color:#ffffff;text-decoration:none;font-weight:600;padding:12px 28px;border-radius:6px;">${label}</a></p>`;
		}
		case 'embedBlock': {
			const url = safeUrl(String(attrs.url ?? ''));
			if (!url) return '';
			const provider = String(attrs.provider ?? 'link');
			if (provider === 'youtube' || provider === 'vimeo') {
				const src = embedSrc({ url: String(attrs.url), provider });
				return `<div style="position:relative;padding-top:56.25%;margin:1.5em 0;"><iframe src="${safeUrl(src)}" style="position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:4px;" allowfullscreen loading="lazy"></iframe></div>`;
			}
			const title = escapeHtml(String(attrs.title ?? attrs.url));
			const thumb = safeUrl(String(attrs.thumbnail ?? ''));
			return `<a href="${url}" style="display:flex;gap:12px;align-items:center;border:1px solid #e5e7eb;border-radius:8px;padding:12px;text-decoration:none;color:inherit;margin:1.5em 0;">${
				thumb ? `<img src="${thumb}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:4px;">` : ''
			}<span><strong>${title}</strong><br><span style="color:#6b7280;font-size:0.85em;">${escapeHtml(String(attrs.url))}</span></span></a>`;
		}
		case 'gallery': {
			const images = (attrs.images ?? []) as ImageRefAttrs[];
			if (images.length === 0) return '';
			const caption = String(attrs.caption ?? '');
			const cells = images
				.map((image) => {
					const src = safeUrl(pickVariant(image.variants, image.src, 800));
					return src
						? `<img src="${src}" alt="${escapeHtml(image.alt ?? '')}" loading="lazy" style="width:100%;height:100%;object-fit:cover;border-radius:4px;">`
						: '';
				})
				.join('');
			return `<figure style="margin:1.5em 0;"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;">${cells}</div>${
				caption ? `<figcaption style="text-align:center;font-size:0.85em;color:#6b7280;margin-top:0.5em;">${escapeHtml(caption)}</figcaption>` : ''
			}</figure>`;
		}
		case 'beforeAfter': {
			const cells = (['before', 'after'] as const)
				.map((slot) => {
					const image = attrs[slot] as ImageRefAttrs | null;
					const label = escapeHtml(String(attrs[`${slot}Label`] ?? ''));
					if (!image) return '';
					const src = safeUrl(pickVariant(image.variants, image.src, 800));
					return `<figure style="margin:0;"><img src="${src}" alt="${escapeHtml(image.alt ?? '')}" loading="lazy" style="width:100%;height:auto;border-radius:4px;"><figcaption style="text-align:center;font-size:0.85em;font-weight:600;color:#374151;margin-top:0.4em;text-transform:uppercase;letter-spacing:0.05em;">${label}</figcaption></figure>`;
				})
				.join('');
			return cells
				? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:1.5em 0;">${cells}</div>`
				: '';
		}
		case 'photoText': {
			const image = attrs.image as ImageRefAttrs | null;
			const side = attrs.side === 'right' ? 'right' : 'left';
			const text = `<div style="min-width:0;flex:1;">${renderInline(node.content)}</div>`;
			const media = image
				? `<img src="${safeUrl(pickVariant(image.variants, image.src, 800))}" alt="${escapeHtml(image.alt ?? '')}" loading="lazy" style="width:40%;height:auto;align-self:flex-start;border-radius:4px;">`
				: '';
			return `<div style="display:flex;gap:16px;margin:1.5em 0;flex-direction:${side === 'right' ? 'row-reverse' : 'row'};">${media}${text}</div>`;
		}
		case 'fullBleedImage': {
			const image = attrs.image as ImageRefAttrs | null;
			if (!image) return '';
			const src = safeUrl(pickVariant(image.variants, image.src, 1600));
			return `<figure style="margin:1.5em -16%;"><img src="${src}" alt="${escapeHtml(image.alt ?? '')}" loading="lazy" style="width:100%;height:auto;"></figure>`;
		}
		default:
			// Unknown node: render children so content is never silently lost.
			return renderNodes(node.content);
	}
}

interface ImageRefAttrs {
	src: string;
	variants: Record<string, string> | null;
	alt?: string;
	width?: number | null;
	height?: number | null;
}
