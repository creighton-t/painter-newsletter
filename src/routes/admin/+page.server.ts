import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const db = locals.supabase;

	const countByStatus = async (status: string) => {
		const { count } = await db
			.from('subscribers')
			.select('id', { count: 'exact', head: true })
			.eq('status', status);
		return count ?? 0;
	};

	const [active, pending, unsubscribed, bounced, complained] = await Promise.all([
		countByStatus('active'),
		countByStatus('pending'),
		countByStatus('unsubscribed'),
		countByStatus('bounced'),
		countByStatus('complained')
	]);

	const { data: recent } = await db
		.from('campaigns')
		.select('id, subject, status, sent_at, recipient_count, updated_at')
		.order('updated_at', { ascending: false })
		.limit(8);

	return {
		counts: { active, pending, unsubscribed, bounced, complained },
		recent: recent ?? []
	};
};
