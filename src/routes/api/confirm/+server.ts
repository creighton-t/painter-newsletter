import { z } from 'zod';
import { messagePage } from '$lib/server/message-page';
import { supabaseAdmin } from '$lib/server/supabase';
import config from '../../../../newsletter.config';
import type { RequestHandler } from './$types';
import type { Subscriber } from '$lib/types';

export const GET: RequestHandler = async ({ url }) => {
	const token = z.uuid().safeParse(url.searchParams.get('token'));
	if (!token.success) {
		return messagePage('Invalid link', 'This confirmation link is not valid. Try subscribing again.', 400);
	}

	const db = supabaseAdmin();
	const { data: subscriber, error } = await db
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

	const { error: updateError } = await db
		.from('subscribers')
		.update({ status: 'active', confirmed_at: new Date().toISOString() })
		.eq('id', subscriber.id)
		.eq('status', 'pending');
	if (updateError) {
		console.error('confirm update failed', updateError);
		return messagePage('Something went wrong', 'Please try the link again in a moment.', 500);
	}

	return messagePage('Subscription confirmed', `You’re on the list for ${config.name}. Welcome!`);
};
