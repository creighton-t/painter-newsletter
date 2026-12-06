import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { postPath } from '$lib/archive';
import { renderEmail, UNSUB_PLACEHOLDER } from '$lib/render/email';
import { appUrl } from '$lib/server/env';
import { resend } from '$lib/server/resend';
import { getSendSettings } from '$lib/server/settings';
import config from '../../../../../../../newsletter.config';
import type { Campaign } from '$lib/types';
import type { RequestHandler } from './$types';

/** Send the rendered campaign to the logged-in admin only. */
export const POST: RequestHandler = async ({ params, locals }) => {
	const id = z.uuid().safeParse(params.id);
	if (!id.success) return json({ ok: false, message: 'Bad campaign id.' }, { status: 400 });

	const adminEmail = locals.user?.email;
	if (!adminEmail) {
		return json({ ok: false, message: 'Your login has no email address.' }, { status: 400 });
	}

	const { data: campaign, error } = await locals.supabase
		.from('campaigns')
		.select('*')
		.eq('id', id.data)
		.maybeSingle<Campaign>();
	if (error || !campaign) {
		return json({ ok: false, message: 'Campaign not found.' }, { status: 404 });
	}

	// Same "View in browser" link the real send carries. Until the post is
	// sent, that page only opens for the logged-in admin (as a preview).
	const webUrl = config.publicArchive ? `${appUrl()}${postPath(campaign)}` : '';
	const html = renderEmail(campaign.body_json, campaign.subject || '(no subject)', webUrl).replaceAll(
		UNSUB_PLACEHOLDER,
		`${appUrl()}/api/unsubscribe?token=test`
	);

	const settings = await getSendSettings(locals.supabase);
	const { error: sendError } = await resend().emails.send({
		from: `${settings.fromName} <${config.fromEmail}>`,
		to: [adminEmail],
		replyTo: settings.replyTo,
		subject: `[Test] ${campaign.subject || '(no subject)'}`,
		html
	});
	if (sendError) {
		console.error('test send failed', sendError);
		return json(
			{ ok: false, message: `Resend rejected the test send: ${sendError.message}` },
			{ status: 502 }
		);
	}

	return json({ ok: true, message: `Test email sent to ${adminEmail}.` });
};
