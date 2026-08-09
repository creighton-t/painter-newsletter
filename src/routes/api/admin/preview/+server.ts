import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { GMAIL_CLIP_BYTES, renderEmail, UNSUB_PLACEHOLDER } from '$lib/render/email';
import { renderWeb } from '$lib/render/web';
import { appUrl } from '$lib/server/env';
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
	const email = renderEmail(doc, subject).replaceAll(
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
