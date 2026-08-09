import { json } from '@sveltejs/kit';
import { requireEnv } from '$lib/server/env';
import { resend } from '$lib/server/resend';
import { supabaseAdmin } from '$lib/server/supabase';
import type { RequestHandler } from './$types';

interface ResendEvent {
	type: string;
	data: {
		email_id?: string;
		to?: string[];
	};
}

/**
 * Resend delivery events. Signature-verified; bounce/complaint flips the
 * subscriber's status so they are never emailed again (the send query only
 * ever selects 'active' subscribers).
 */
export const POST: RequestHandler = async ({ request }) => {
	const payload = await request.text();

	let event: ResendEvent;
	try {
		event = resend().webhooks.verify({
			payload,
			headers: {
				id: request.headers.get('svix-id') ?? '',
				timestamp: request.headers.get('svix-timestamp') ?? '',
				signature: request.headers.get('svix-signature') ?? ''
			},
			webhookSecret: requireEnv('RESEND_WEBHOOK_SECRET')
		}) as unknown as ResendEvent;
	} catch (error) {
		console.error('webhook signature verification failed', error);
		return json({ ok: false, message: 'Invalid signature.' }, { status: 401 });
	}

	const map: Record<string, { send: string; subscriber?: string }> = {
		'email.delivered': { send: 'delivered' },
		'email.bounced': { send: 'bounced', subscriber: 'bounced' },
		'email.complained': { send: 'complained', subscriber: 'complained' }
	};
	const action = map[event.type];
	if (!action) return json({ ok: true, message: 'Ignored.' });

	const db = supabaseAdmin();
	const emailId = event.data.email_id;

	if (emailId) {
		const { error } = await db
			.from('sends')
			.update({ status: action.send, updated_at: new Date().toISOString() })
			.eq('provider_message_id', emailId)
			// a bounce/complaint must never be downgraded by a late 'delivered'
			.not('status', 'in', '("bounced","complained")');
		if (error) console.error('webhook send update failed', error);
	}

	if (action.subscriber) {
		const recipient = event.data.to?.[0]?.toLowerCase();
		if (recipient) {
			// Covers broadcast sends AND transactional (confirmation) bounces.
			const { error } = await db
				.from('subscribers')
				.update({ status: action.subscriber })
				.eq('email', recipient)
				.in('status', ['active', 'pending']);
			if (error) console.error('webhook subscriber update failed', error);
		}
	}

	return json({ ok: true });
};
