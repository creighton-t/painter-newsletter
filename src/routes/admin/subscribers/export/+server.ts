import type { Subscriber } from '$lib/types';
import type { RequestHandler } from './$types';

/** CSV export of the whole list. */
export const GET: RequestHandler = async ({ locals }) => {
	const rows: Subscriber[] = [];
	const chunk = 1000;
	for (let from = 0; ; from += chunk) {
		const { data, error } = await locals.supabase
			.from('subscribers')
			.select('*')
			.order('created_at')
			.range(from, from + chunk - 1);
		if (error) return new Response('Export failed.', { status: 500 });
		rows.push(...((data ?? []) as Subscriber[]));
		if (!data || data.length < chunk) break;
	}

	const esc = (value: string | null) => `"${(value ?? '').replaceAll('"', '""')}"`;
	const csv = [
		'email,status,created_at,confirmed_at',
		...rows.map((row) => [esc(row.email), row.status, row.created_at, row.confirmed_at ?? ''].join(','))
	].join('\n');

	return new Response(csv, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="subscribers-${new Date().toISOString().slice(0, 10)}.csv"`
		}
	});
};
