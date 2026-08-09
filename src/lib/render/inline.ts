import config from '../../../newsletter.config';
import { escapeHtml, safeUrl } from './escape';
import type { TiptapNode } from '$lib/types';

/**
 * Shared inline (text + marks) rendering. Both renderers inline all styles:
 * the web page tolerates inline styles fine, and email requires them, so one
 * implementation serves both.
 */
export function renderInline(nodes: TiptapNode[] | undefined): string {
	if (!nodes) return '';
	return nodes
		.map((node) => {
			if (node.type === 'hardBreak') return '<br>';
			if (node.type !== 'text' || node.text == null) return '';
			let html = escapeHtml(node.text);
			for (const mark of node.marks ?? []) {
				switch (mark.type) {
					case 'bold':
						html = `<strong>${html}</strong>`;
						break;
					case 'italic':
						html = `<em>${html}</em>`;
						break;
					case 'strike':
						html = `<s>${html}</s>`;
						break;
					case 'code':
						html = `<code style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:0.9em;background-color:#f3f4f6;border-radius:4px;padding:1px 5px;">${html}</code>`;
						break;
					case 'link': {
						const href = safeUrl(String(mark.attrs?.href ?? ''));
						if (href) {
							html = `<a href="${href}" style="color:${config.accentColor};text-decoration:underline;">${html}</a>`;
						}
						break;
					}
				}
			}
			return html;
		})
		.join('');
}

/** Pick the best image URL at or under maxWidth from a variants map. */
export function pickVariant(
	variants: Record<string, string> | null | undefined,
	fallback: string,
	maxWidth: number
): string {
	if (!variants) return fallback;
	const widths = Object.keys(variants)
		.map(Number)
		.filter((w) => Number.isFinite(w))
		.sort((a, b) => a - b);
	let chosen: number | null = null;
	for (const width of widths) {
		if (width <= maxWidth) chosen = width;
	}
	chosen ??= widths[0] ?? null;
	return chosen != null ? variants[String(chosen)] : fallback;
}
