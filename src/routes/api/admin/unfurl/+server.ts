import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';

const Input = z.object({ url: z.url('Enter a full URL, starting with https://') });

interface Unfurled {
	url: string;
	provider: 'youtube' | 'vimeo' | 'instagram' | 'link';
	title: string;
	thumbnail: string;
}

/**
 * Resolve embed metadata once, at insert time. YouTube and Vimeo have public
 * oEmbed endpoints; Instagram's requires an API token, so those become a
 * plain link card.
 */
export const POST: RequestHandler = async ({ request, fetch }) => {
	const parsed = Input.safeParse(await request.json().catch(() => null));
	if (!parsed.success) {
		return json({ ok: false, message: parsed.error.issues[0]?.message ?? 'Invalid URL.' }, { status: 400 });
	}

	const raw = parsed.data.url;
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return json({ ok: false, message: 'Enter a full URL, starting with https://' }, { status: 400 });
	}

	const host = url.hostname.replace(/^www\./, '');
	const result: Unfurled = { url: raw, provider: 'link', title: '', thumbnail: '' };

	try {
		if (host === 'youtube.com' || host === 'youtu.be' || host === 'm.youtube.com') {
			result.provider = 'youtube';
			const id = host === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v');
			if (id) result.thumbnail = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
			const oembed = await fetch(
				`https://www.youtube.com/oembed?url=${encodeURIComponent(raw)}&format=json`
			);
			if (oembed.ok) {
				const data = await oembed.json();
				result.title = data.title ?? '';
				if (data.thumbnail_url) result.thumbnail = data.thumbnail_url;
			}
		} else if (host === 'vimeo.com' || host === 'player.vimeo.com') {
			result.provider = 'vimeo';
			const oembed = await fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(raw)}`);
			if (oembed.ok) {
				const data = await oembed.json();
				result.title = data.title ?? '';
				result.thumbnail = data.thumbnail_url ?? '';
			}
		} else if (host === 'instagram.com') {
			// Instagram's oEmbed needs an access token; fall back to a link card.
			result.provider = 'instagram';
			result.title = 'View on Instagram';
		}
	} catch (error) {
		console.error('unfurl failed', error);
		// Keep whatever we resolved; a bare link card still works.
	}

	if (!result.title) result.title = raw;
	return json(result);
};
