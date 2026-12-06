import type { Actions, PageServerLoad } from './$types';
import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { postPath } from '$lib/archive';
import { getHiddenIds, PUBLIC_STATUSES, setHidden } from '$lib/server/archive';
import config from '../../../../newsletter.config';

export interface CampaignStats {
	sent: number;
	delivered: number;
	bounced: number;
	complained: number;
	failed: number;
	queued: number;
}

export const load: PageServerLoad = async ({ locals }) => {
	const { data: campaigns, error } = await locals.supabase
		.from('campaigns')
		.select('id, subject, status, created_at, sent_at, recipient_count, updated_at')
		.order('updated_at', { ascending: false })
		.limit(100);
	if (error) console.error('campaigns load failed', error);

	const ids = (campaigns ?? []).filter((c) => c.status !== 'draft').map((c) => c.id);
	const stats: Record<string, CampaignStats> = {};
	if (ids.length > 0) {
		// One pass over send rows for the listed campaigns; fine at the
		// "few thousand subscribers" scale this tool targets.
		const { data: sends } = await locals.supabase
			.from('sends')
			.select('campaign_id, status')
			.in('campaign_id', ids);
		for (const row of sends ?? []) {
			const s = (stats[row.campaign_id] ??= {
				sent: 0,
				delivered: 0,
				bounced: 0,
				complained: 0,
				failed: 0,
				queued: 0
			});
			if (row.status in s) s[row.status as keyof CampaignStats] += 1;
		}
	}

	// Public archive: link + listed/hidden state for every post that has a page.
	const hidden = config.publicArchive ? await getHiddenIds(locals.supabase) : new Set<string>();
	const archive: Record<string, { path: string; hidden: boolean }> = {};
	if (config.publicArchive) {
		for (const campaign of campaigns ?? []) {
			if ((PUBLIC_STATUSES as readonly string[]).includes(campaign.status)) {
				archive[campaign.id] = { path: postPath(campaign), hidden: hidden.has(campaign.id) };
			}
		}
	}

	return { campaigns: campaigns ?? [], stats, archive };
};

export const actions: Actions = {
	delete: async ({ request, locals }) => {
		const form = await request.formData();
		const id = z.uuid().safeParse(String(form.get('id') ?? ''));
		if (!id.success) return fail(400, { message: 'Bad campaign id.' });

		// Only drafts can be deleted; sent history is permanent.
		const { error } = await locals.supabase
			.from('campaigns')
			.delete()
			.eq('id', id.data)
			.eq('status', 'draft');
		if (error) return fail(500, { message: 'Deleting the draft failed.' });
		return { message: 'Draft deleted.' };
	},

	/** Hide a sent post from the public archive list, or list it again. */
	visibility: async ({ request, locals }) => {
		const form = await request.formData();
		const id = z.uuid().safeParse(String(form.get('id') ?? ''));
		if (!id.success) return fail(400, { message: 'Bad campaign id.' });
		const hide = form.get('hidden') === '1';

		if (!(await setHidden(locals.supabase, id.data, hide))) {
			return fail(500, { message: 'Changing the archive setting failed.' });
		}
		return {
			message: hide
				? 'Hidden from the archive. The link from the email still works, but the post is no longer listed.'
				: 'Listed in the archive again.'
		};
	}
};
