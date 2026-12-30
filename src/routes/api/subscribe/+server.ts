import { json, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { corsHeaders } from '$lib/server/cors';
import { appUrl } from '$lib/server/env';
import { messagePage } from '$lib/server/message-page';
import { rateLimited } from '$lib/server/rate-limit';
import { resend } from '$lib/server/resend';
import { getSendSettings } from '$lib/server/settings';
import { issueCheck, verifyCheck } from '$lib/server/signup-check';
import { supabaseAdmin } from '$lib/server/supabase';
import { confirmationEmail } from '$lib/server/transactional-emails';
import config from '../../../../newsletter.config';
import type { RequestHandler } from './$types';
import type { Subscriber } from '$lib/types';

const SubscribeInput = z.object({
	email: z.email('That doesn’t look like an email address.').max(254),
	// Honeypot: real people never fill this in.
	website: z.string().max(0).optional().or(z.literal('')),
	// Token from the first step, sent back by the second button press.
	check: z.string().max(100).optional()
});

const GENERIC_OK =
	'Almost there. Check your inbox (and spam folder) for a confirmation email. We send at most one a day.';

const DAY_MS = 24 * 60 * 60 * 1000;

export const OPTIONS: RequestHandler = ({ request }) => {
	return new Response(null, { status: 204, headers: corsHeaders(request.headers.get('origin')) });
};

export const POST: RequestHandler = async (event) => {
	const { request } = event;
	const headers = corsHeaders(request.headers.get('origin'));
	const contentType = request.headers.get('content-type') ?? '';
	const isForm =
		contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data');

	const respond = (status: number, message: string, ok: boolean): Response => {
		if (isForm && ok) redirect(303, '/subscribed');
		if (isForm) redirect(303, `/subscribed?error=${encodeURIComponent(message)}`);
		return json({ ok, message }, { status, headers });
	};

	/**
	 * Step one of two: nothing is stored or emailed yet, we only hand back a
	 * token and ask for one more press. 428 so that an older copy of the form
	 * (which doesn't know about the step) shows the message as an error
	 * instead of claiming success.
	 */
	const askToContinue = (email: string, token: string, note = ''): Response => {
		if (isForm) {
			return messagePage(
				'One more step',
				`${note}Press the button and we’ll email you a link to finish signing up.`,
				200,
				{ url: '/api/subscribe', label: 'Send my confirmation email', fields: { email, check: token } }
			);
		}
		return json(
			{
				ok: false,
				step: 'check',
				check: token,
				message: `${note}One more step: press the button to get your confirmation email. No button? Refresh the page and try again.`
			},
			{ status: 428, headers }
		);
	};

	// Two requests per signup, so twice the default.
	if (rateLimited(event.getClientAddress(), 10)) {
		return respond(429, 'Too many attempts. Please try again in a minute.', false);
	}

	let raw: Record<string, unknown>;
	try {
		if (isForm) {
			const form = await request.formData();
			raw = Object.fromEntries(form.entries());
		} else {
			raw = await request.json();
		}
	} catch {
		return respond(400, 'Invalid request body.', false);
	}

	const parsed = SubscribeInput.safeParse(raw);
	if (!parsed.success) {
		return respond(400, parsed.error.issues[0]?.message ?? 'Invalid input.', false);
	}
	// Honeypot tripped: pretend success, do nothing.
	if (parsed.data.website) {
		return respond(200, GENERIC_OK, true);
	}

	const email = parsed.data.email.toLowerCase().trim();

	// No token, or one that is forged or too old: (re)start at step one.
	const check = parsed.data.check ? verifyCheck(email, parsed.data.check) : 'invalid';
	if (check === 'too-fast') {
		return askToContinue(email, parsed.data.check as string, 'That was quick. ');
	}
	if (check !== 'ok') {
		return askToContinue(email, issueCheck(email));
	}

	const db = supabaseAdmin();

	const { data: existing, error: lookupError } = await db
		.from('subscribers')
		.select('*')
		.eq('email', email)
		.maybeSingle<Subscriber>();
	if (lookupError) {
		console.error('subscribe lookup failed', lookupError);
		return respond(500, 'Something went wrong. Please try again.', false);
	}

	let subscriber: Subscriber | null = existing;

	if (!existing) {
		const { data: created, error: insertError } = await db
			.from('subscribers')
			.insert({ email })
			.select('*')
			.single<Subscriber>();
		if (insertError) {
			console.error('subscribe insert failed', insertError);
			return respond(500, 'Something went wrong. Please try again.', false);
		}
		subscriber = created;
	} else if (existing.status === 'unsubscribed') {
		// Re-subscribe: back to pending with fresh tokens, confirm again.
		const { data: updated, error: updateError } = await db
			.from('subscribers')
			.update({
				status: 'pending',
				confirm_token: crypto.randomUUID(),
				unsub_token: crypto.randomUUID(),
				confirmed_at: null
			})
			.eq('id', existing.id)
			.select('*')
			.single<Subscriber>();
		if (updateError) {
			console.error('subscribe re-optin failed', updateError);
			return respond(500, 'Something went wrong. Please try again.', false);
		}
		subscriber = updated;
	} else if (existing.status !== 'pending') {
		// active, bounced, complained: same generic response, no email.
		// Never reveal whether an address is on the list.
		return respond(200, GENERIC_OK, true);
	}

	if (!subscriber) return respond(500, 'Something went wrong. Please try again.', false);

	const confirmUrl = `${appUrl()}/api/confirm?token=${subscriber.confirm_token}`;
	const { subject, html, text } = confirmationEmail(confirmUrl);
	const settings = await getSendSettings(db);
	const dayNumber = Math.floor((Date.now() - Date.parse(subscriber.created_at)) / DAY_MS);
	const { error: sendError } = await resend().emails.send(
		{
			from: `${settings.fromName} <${config.fromEmail}>`,
			to: [email],
			replyTo: settings.replyTo,
			subject,
			html,
			text
		},
		// One confirmation email per address per day (counted from when the
		// address was first entered): Resend drops repeats of the same key.
		// The confirm token is in there because a re-subscribe gets a new one.
		{ idempotencyKey: `confirm/${subscriber.confirm_token}/${dayNumber}` }
	);
	// Both of these mean today's email is already out or on its way (a double
	// press, or the sender name or template changed since), so not a failure.
	const alreadySent =
		sendError?.name === 'invalid_idempotent_request' || sendError?.name === 'concurrent_idempotent_requests';
	if (sendError && !alreadySent) {
		console.error('confirmation email failed', sendError);
		return respond(500, 'We couldn’t send the confirmation email. Please try again later.', false);
	}

	return respond(200, GENERIC_OK, true);
};
