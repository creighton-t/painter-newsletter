import { z } from 'zod';
import { messagePage } from '$lib/server/message-page';
import { supabaseAdmin } from '$lib/server/supabase';
import config from '../../../../newsletter.config';
import type { RequestHandler } from './$types';
import type { Subscriber } from '$lib/types';

async function unsubscribe(rawToken: string | null): Promise<{ ok: boolean; already?: boolean }> {
	const token = z.uuid().safeParse(rawToken);
	if (!token.success) return { ok: false };

	const db = supabaseAdmin();
	const { data: subscriber, error } = await db
		.from('subscribers')
		.select('*')
		.eq('unsub_token', token.data)
		.maybeSingle<Subscriber>();
	if (error || !subscriber) return { ok: false };

	if (subscriber.status === 'unsubscribed') return { ok: true, already: true };

	// Bounced/complained stay as they are — they're already suppressed.
	if (subscriber.status === 'pending' || subscriber.status === 'active') {
		const { error: updateError } = await db
			.from('subscribers')
			.update({ status: 'unsubscribed' })
			.eq('id', subscriber.id);
		if (updateError) {
			console.error('unsubscribe update failed', updateError);
			return { ok: false };
		}
	}
	return { ok: true };
}

export const GET: RequestHandler = async ({ url }) => {
	const result = await unsubscribe(url.searchParams.get('token'));
	if (!result.ok) {
		return messagePage('Invalid link', 'This unsubscribe link is not valid.', 400);
	}
	return messagePage(
		'Unsubscribed',
		result.already
			? `You were already unsubscribed from ${config.name}.`
			: `You won’t get any more emails from ${config.name}.`
	);
};

/**
 * One-click unsubscribe (RFC 8058): mail clients POST here from the
 * List-Unsubscribe header with no user interaction. Must return 2xx.
 */
export const POST: RequestHandler = async ({ url }) => {
	const result = await unsubscribe(url.searchParams.get('token'));
	return new Response(result.ok ? 'OK' : 'Invalid token', { status: result.ok ? 200 : 400 });
};
