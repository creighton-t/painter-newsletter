import { json, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { corsHeaders } from '$lib/server/cors';
import { appUrl } from '$lib/server/env';
import { rateLimited } from '$lib/server/rate-limit';
import { resend } from '$lib/server/resend';
import { getSendSettings } from '$lib/server/settings';
import { supabaseAdmin } from '$lib/server/supabase';
import { confirmationEmail } from '$lib/server/transactional-emails';
import config from '../../../../newsletter.config';
import type { RequestHandler } from './$types';
import type { Subscriber } from '$lib/types';

const SubscribeInput = z.object({
	email: z.email('That doesn’t look like an email address.').max(254),
	// Honeypot: real people never fill this in.
	website: z.string().max(0).optional().or(z.literal(''))
});

const GENERIC_OK = 'Almost there — check your inbox for a confirmation email.';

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

	if (rateLimited(event.getClientAddress())) {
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
	const { error: sendError } = await resend().emails.send(
		{
			from: `${settings.fromName} <${config.fromEmail}>`,
			to: [email],
			replyTo: settings.replyTo,
			subject,
			html,
			text
		},
		// Hourly bucket: blocks duplicate sends from double-clicks and retries,
		// still lets someone request a fresh confirmation email later.
		{ idempotencyKey: `confirm/${subscriber.id}/${Math.floor(Date.now() / 3_600_000)}` }
	);
	if (sendError) {
		console.error('confirmation email failed', sendError);
		return respond(500, 'We couldn’t send the confirmation email. Please try again later.', false);
	}

	return respond(200, GENERIC_OK, true);
};
