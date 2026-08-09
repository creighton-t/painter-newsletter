import { error } from '@sveltejs/kit';
import type { Campaign } from '$lib/types';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	const { data: campaign, error: loadError } = await locals.supabase
		.from('campaigns')
		.select('*')
		.eq('id', params.id)
		.maybeSingle<Campaign>();

	if (loadError) {
		console.error('campaign load failed', loadError);
		error(500, 'Could not load this draft.');
	}
	if (!campaign) error(404, 'Draft not found.');

	const { count } = await locals.supabase
		.from('subscribers')
		.select('id', { count: 'exact', head: true })
		.eq('status', 'active');

	return { campaign, activeCount: count ?? 0 };
};
