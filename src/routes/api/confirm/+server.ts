import { z } from 'zod';
import { messagePage } from '$lib/server/message-page';
import { resend } from '$lib/server/resend';
import { getSendSettings } from '$lib/server/settings';
import { supabaseAdmin } from '$lib/server/supabase';
import { newSubscriberEmail } from '$lib/server/transactional-emails';
import config from '../../../../newsletter.config';
import type { RequestHandler } from './$types';
import type { Subscriber } from '$lib/types';

/** The pending subscriber a confirm link belongs to, or the page that says why there isn't one. */
async function findPending(rawToken: unknown): Promise<Subscriber | Response> {
	const token = z.uuid().safeParse(rawToken);
	if (!token.success) {
		return messagePage('Invalid link', 'This confirmation link is not valid. Try subscribing again.', 400);
	}

	const { data: subscriber, error } = await supabaseAdmin()
		.from('subscribers')
		.select('*')
		.eq('confirm_token', token.data)
		.maybeSingle<Subscriber>();

	if (error) {
		console.error('confirm lookup failed', error);
		return messagePage('Something went wrong', 'Please try the link again in a moment.', 500);
	}
	if (!subscriber) {
		return messagePage('Invalid link', 'This confirmation link is not valid. Try subscribing again.', 404);
	}
	if (subscriber.status === 'active') {
		return messagePage('Already confirmed', `You’re already subscribed to ${config.name}.`);
	}
	if (subscriber.status !== 'pending') {
		return messagePage('Link expired', 'This confirmation link is no longer valid. Try subscribing again.', 410);
	}
	return subscriber;
}

/**
 * The link in the email. Changes nothing by itself: mail security scanners
 * open every link in a message, and that must not count as a confirmation.
 */
export const GET: RequestHandler = async ({ url }) => {
	const found = await findPending(url.searchParams.get('token'));
	if (found instanceof Response) return found;

	return messagePage('Confirm your subscription', `Press the button to start getting ${config.name}.`, 200, {
		url: '/api/confirm',
		label: 'Confirm subscription',
		fields: { token: found.confirm_token }
	});
};

export const POST: RequestHandler = async ({ request }) => {
	const form = await request.formData().catch(() => null);
	const found = await findPending(form?.get('token'));
	if (found instanceof Response) return found;

	const db = supabaseAdmin();
	const { data: confirmed, error: updateError } = await db
		.from('subscribers')
		.update({ status: 'active', confirmed_at: new Date().toISOString() })
		.eq('id', found.id)
		.eq('status', 'pending')
		.select('id');
	if (updateError) {
		console.error('confirm update failed', updateError);
		return messagePage('Something went wrong', 'Please try the link again in a moment.', 500);
	}

	// Only the request that actually flipped the row sends the alert, so a
	// double press doesn't send two.
	if (confirmed?.length) await alertOwner(found);

	return messagePage('Subscription confirmed', `You’re on the list for ${config.name}. Welcome!`);
};

/** Tell the newsletter's owner about a new subscriber. Never fails the confirmation. */
async function alertOwner(subscriber: Subscriber): Promise<void> {
	try {
		const db = supabaseAdmin();
		const [settings, { count }] = await Promise.all([
			getSendSettings(db),
			db.from('subscribers').select('id', { count: 'exact', head: true }).eq('status', 'active')
		]);
		const { error } = await resend().emails.send(
			{
				from: `${config.name} <${config.fromEmail}>`,
				to: [settings.replyTo],
				...newSubscriberEmail(subscriber.email, count)
			},
			{ idempotencyKey: `new-subscriber/${subscriber.confirm_token}` }
		);
		if (error) console.error('new subscriber alert failed', error);
	} catch (error) {
		console.error('new subscriber alert failed', error);
	}
}
