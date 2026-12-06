import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { GMAIL_CLIP_BYTES, renderEmail, UNSUB_PLACEHOLDER } from '$lib/render/email';
import { renderWeb } from '$lib/render/web';
import { appUrl } from '$lib/server/env';
import config from '../../../../../newsletter.config';
import type { TiptapDoc } from '$lib/types';
import type { RequestHandler } from './$types';

const Input = z.object({
	subject: z.string().max(300),
	body_json: z.looseObject({ type: z.literal('doc') })
});

/** Stateless preview: renders whatever the compose screen currently holds. */
export const POST: RequestHandler = async ({ request }) => {
	const parsed = Input.safeParse(await request.json().catch(() => null));
	if (!parsed.success) {
		return json({ ok: false, message: 'Invalid preview request.' }, { status: 400 });
	}

	const doc = parsed.data.body_json as TiptapDoc;
	const subject = parsed.data.subject || '(no subject)';
	// The preview has no campaign id, so the link points at the archive list;
	// it is there so the layout and the size estimate match the real email.
	const webUrl = config.publicArchive ? `${appUrl()}/archive` : '';
	const email = renderEmail(doc, subject, webUrl).replaceAll(
		UNSUB_PLACEHOLDER,
		`${appUrl()}/api/unsubscribe?token=preview`
	);
	const emailBytes = new TextEncoder().encode(email).length;

	return json({
		ok: true,
		web: renderWeb(doc),
		email,
		emailBytes,
		gmailClipBytes: GMAIL_CLIP_BYTES
	});
};
