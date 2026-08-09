import { json } from '@sveltejs/kit';
import { UNSUB_PLACEHOLDER } from '$lib/render/email';
import { appUrl, requireEnv } from '$lib/server/env';
import { resend } from '$lib/server/resend';
import { getSendSettings } from '$lib/server/settings';
import { supabaseAdmin } from '$lib/server/supabase';
import config from '../../../../../newsletter.config';
import type { Campaign } from '$lib/types';
import type { RequestHandler } from './$types';

const BATCH_SIZE = 80; // Resend batch endpoint max is 100

interface ClaimedSend {
	send_id: string;
	email: string;
	unsub_token: string;
}

/**
 * Vercel cron (every minute): drain queued campaigns in batches through
 * Resend's batch endpoint. Claiming happens atomically in Postgres
 * (claim_queued_sends), so overlapping runs never double-send.
 */
export const GET: RequestHandler = async ({ request }) => {
	if (request.headers.get('authorization') !== `Bearer ${requireEnv('CRON_SECRET')}`) {
		return json({ ok: false, message: 'Unauthorized.' }, { status: 401 });
	}

	const db = supabaseAdmin();
	const { data: campaigns, error } = await db
		.from('campaigns')
		.select('*')
		.in('status', ['queued', 'sending'])
		.order('created_at')
		.limit(1);
	if (error) {
		console.error('cron: campaign lookup failed', error);
		return json({ ok: false, message: 'Campaign lookup failed.' }, { status: 500 });
	}
	const campaign = campaigns?.[0] as (Campaign & { rendered_html: string | null }) | undefined;
	if (!campaign) return json({ ok: true, message: 'Nothing to send.' });

	if (!campaign.rendered_html) {
		await db.from('campaigns').update({ status: 'failed' }).eq('id', campaign.id);
		return json({ ok: false, message: 'Campaign had no rendered HTML; marked failed.' }, { status: 500 });
	}

	if (campaign.status === 'queued') {
		await db.from('campaigns').update({ status: 'sending' }).eq('id', campaign.id);
	}

	const { data: claimed, error: claimError } = await db.rpc('claim_queued_sends', {
		p_campaign_id: campaign.id,
		p_limit: BATCH_SIZE
	});
	if (claimError) {
		console.error('cron: claim failed', claimError);
		return json({ ok: false, message: 'Claiming queued sends failed.' }, { status: 500 });
	}

	const batch = (claimed ?? []) as ClaimedSend[];
	if (batch.length === 0) {
		// Queue is drained: the campaign is done.
		await db
			.from('campaigns')
			.update({ status: 'sent', sent_at: new Date().toISOString() })
			.eq('id', campaign.id)
			.eq('status', 'sending');
		return json({ ok: true, message: `Campaign ${campaign.id} fully sent.` });
	}

	const base = appUrl();
	const settings = await getSendSettings(db);
	const emails = batch.map((row) => {
		const unsubUrl = `${base}/api/unsubscribe?token=${row.unsub_token}`;
		return {
			from: `${settings.fromName} <${config.fromEmail}>`,
			to: [row.email],
			replyTo: settings.replyTo,
			subject: campaign.subject,
			html: (campaign.rendered_html as string).replaceAll(UNSUB_PLACEHOLDER, unsubUrl),
			headers: {
				'List-Unsubscribe': `<${unsubUrl}>`,
				'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
			}
		};
	});

	const { data: sent, error: sendError } = await resend().batch.send(emails, {
		idempotencyKey: `batch-sends/${batch[0].send_id}`
	});

	if (sendError) {
		console.error('cron: batch send failed', sendError);
		const ids = batch.map((row) => row.send_id);
		await db.from('sends').update({ status: 'failed', updated_at: new Date().toISOString() }).in('id', ids);
		return json({ ok: false, message: `Batch send failed: ${sendError.message}` }, { status: 502 });
	}

	// Record provider message ids (same order as the request).
	const results = sent?.data ?? [];
	await Promise.all(
		results.map((result, index) =>
			result?.id
				? db
						.from('sends')
						.update({ provider_message_id: result.id, updated_at: new Date().toISOString() })
						.eq('id', batch[index].send_id)
				: Promise.resolve(null)
		)
	);

	return json({ ok: true, message: `Sent batch of ${batch.length} for campaign ${campaign.id}.` });
};
