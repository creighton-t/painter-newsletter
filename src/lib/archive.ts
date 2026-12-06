import { pickVariant } from '$lib/render/inline';
import type { TiptapDoc, TiptapNode } from '$lib/types';

/**
 * Public archive helpers (pure, shared by the server routes and the email
 * renderer's "view in browser" link).
 *
 * A post's public URL is /p/<subject-as-slug>-<first 8 hex chars of its id>.
 * The id fragment is what identifies the post, so no slug column is needed
 * and the link keeps working whatever the subject text is.
 */

export function slugify(text: string): string {
	return text
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/['’]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 60)
		.replace(/-+$/g, '');
}

export function postSlug(post: { id: string; subject: string }): string {
	const fragment = post.id.slice(0, 8).toLowerCase();
	const words = slugify(post.subject);
	return words ? `${words}-${fragment}` : fragment;
}

export function postPath(post: { id: string; subject: string }): string {
	return `/p/${postSlug(post)}`;
}

/** The id fragment at the end of a slug, or null if the slug is malformed. */
export function slugIdFragment(slug: string): string | null {
	const match = /(?:^|-)([0-9a-f]{8})$/.exec(slug.toLowerCase());
	return match ? match[1] : null;
}

/** Plain-text excerpt from the first paragraphs of a post. */
export function excerpt(doc: TiptapDoc | null | undefined, maxLength = 180): string {
	const parts: string[] = [];
	let length = 0;
	for (const node of doc?.content ?? []) {
		if (node.type !== 'paragraph' && node.type !== 'photoText') continue;
		const text = plainText(node).replace(/\s+/g, ' ').trim();
		if (!text) continue;
		parts.push(text);
		length += text.length + 1;
		if (length >= maxLength) break;
	}
	const joined = parts.join(' ');
	if (joined.length <= maxLength) return joined;
	const cut = joined.slice(0, maxLength);
	const lastSpace = cut.lastIndexOf(' ');
	return `${cut.slice(0, lastSpace > maxLength * 0.6 ? lastSpace : maxLength).replace(/[\s.,;:!?-]+$/, '')}…`;
}

function plainText(node: TiptapNode): string {
	if (node.type === 'hardBreak') return ' ';
	if (node.text != null) return node.text;
	return (node.content ?? []).map(plainText).join('');
}

interface ImageRef {
	src?: string;
	variants?: Record<string, string> | null;
}

/** URL of the first image in a post (for the archive thumbnail / share card). */
export function firstImage(doc: TiptapDoc | null | undefined, maxWidth = 800): string {
	for (const node of doc?.content ?? []) {
		const attrs = node.attrs ?? {};
		let ref: ImageRef | null = null;
		if (node.type === 'postImage') ref = attrs as ImageRef;
		else if (node.type === 'fullBleedImage' || node.type === 'photoText') ref = attrs.image as ImageRef | null;
		else if (node.type === 'gallery') ref = ((attrs.images ?? []) as ImageRef[])[0] ?? null;
		else if (node.type === 'beforeAfter') ref = (attrs.after ?? attrs.before) as ImageRef | null;
		if (!ref) continue;
		const url = pickVariant(ref.variants, String(ref.src ?? ''), maxWidth);
		if (/^https?:/i.test(url)) return url;
	}
	return '';
}
