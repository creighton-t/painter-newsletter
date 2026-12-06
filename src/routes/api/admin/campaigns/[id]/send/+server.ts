import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { postPath } from '$lib/archive';
import { renderEmail } from '$lib/render/email';
import { appUrl, requireEnv } from '$lib/server/env';
import { supabaseAdmin } from '$lib/server/supabase';
import config from '../../../../../../../newsletter.config';
import type { Campaign } from '$lib/types';
import type { RequestHandler } from './$types';

/**
 * Queue a campaign: render the email once, snapshot all active subscribers
 * into `sends` rows, flip the campaign to 'queued'. The cron route drains it.
 */
export const POST: RequestHandler = async ({ params, locals }) => {
	const id = z.uuid().safeParse(params.id);
	if (!id.success) return json({ ok: false, message: 'Bad campaign id.' }, { status: 400 });

	const { data: campaign, error } = await locals.supabase
		.from('campaigns')
		.select('*')
		.eq('id', id.data)
		.maybeSingle<Campaign>();
	if (error || !campaign) return json({ ok: false, message: 'Campaign not found.' }, { status: 404 });
	if (campaign.status !== 'draft') {
		return json({ ok: false, message: `This campaign was already ${campaign.status}.` }, { status: 409 });
	}
	if (!campaign.subject.trim()) {
		return json({ ok: false, message: 'Give the email a subject line before sending.' }, { status: 400 });
	}

	const db = supabaseAdmin();
	const { data: active, error: subsError } = await db
		.from('subscribers')
		.select('id')
		.eq('status', 'active');
	if (subsError) {
		console.error('subscriber snapshot failed', subsError);
		return json({ ok: false, message: 'Could not load subscribers.' }, { status: 500 });
	}
	if (!active || active.length === 0) {
		return json({ ok: false, message: 'There are no active subscribers to send to yet.' }, { status: 400 });
	}

	const webUrl = config.publicArchive ? `${appUrl()}${postPath(campaign)}` : '';
	const html = renderEmail(campaign.body_json, campaign.subject, webUrl);

	// Mark 'queued' first so a crash mid-snapshot never leaves a half-sent
	// draft that could be edited and re-sent.
	const { data: queued, error: statusError } = await db
		.from('campaigns')
		.update({ status: 'queued', rendered_html: html, recipient_count: active.length })
		.eq('id', campaign.id)
		.eq('status', 'draft')
		.select('id')
		.maybeSingle();
	if (statusError || !queued) {
		return json({ ok: false, message: 'Could not queue the campaign. Try again.' }, { status: 409 });
	}

	const rows = active.map((subscriber) => ({
		campaign_id: campaign.id,
		subscriber_id: subscriber.id
	}));
	// upsert with ignoreDuplicates so a retried request never duplicates rows
	const { error: snapshotError } = await db
		.from('sends')
		.upsert(rows, { onConflict: 'campaign_id,subscriber_id', ignoreDuplicates: true });
	if (snapshotError) {
		console.error('sends snapshot failed', snapshotError);
		await db.from('campaigns').update({ status: 'failed' }).eq('id', campaign.id);
		return json({ ok: false, message: 'Could not queue the recipients. The campaign was marked failed.' }, { status: 500 });
	}

	// Kick the drain immediately so small lists go out right away even on
	// Vercel plans where the cron only fires occasionally. Each call sends
	// one batch; the cron picks up whatever is left.
	let drained = 0;
	try {
		const secret = requireEnv('CRON_SECRET');
		const deadline = Date.now() + 8_000;
		for (let i = 0; i < 3 && Date.now() < deadline; i++) {
			const res = await fetch(`${appUrl()}/api/cron/send`, {
				headers: { authorization: `Bearer ${secret}` }
			});
			if (!res.ok) break;
			drained++;
		}
	} catch (error) {
		console.error('immediate drain failed (cron will pick it up)', error);
	}

	return json({
		ok: true,
		message: `Queued for ${active.length} subscriber${active.length === 1 ? '' : 's'}.${
			drained > 0 ? ' Sending has started.' : ' Sending starts with the next cron run.'
		}`
	});
};
