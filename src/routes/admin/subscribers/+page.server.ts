import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import type { Subscriber } from '$lib/types';
import type { Actions, PageServerLoad } from './$types';

const PAGE_SIZE = 50;

export const load: PageServerLoad = async ({ locals, url }) => {
	const search = url.searchParams.get('q')?.trim() ?? '';
	const pageNum = Math.max(1, Number(url.searchParams.get('page')) || 1);

	let query = locals.supabase
		.from('subscribers')
		.select('*', { count: 'exact' })
		.order('created_at', { ascending: false })
		.range((pageNum - 1) * PAGE_SIZE, pageNum * PAGE_SIZE - 1);
	if (search) query = query.ilike('email', `%${search}%`);

	const { data, count, error } = await query;
	if (error) console.error('subscribers load failed', error);

	return {
		subscribers: (data ?? []) as Subscriber[],
		total: count ?? 0,
		page: pageNum,
		pageSize: PAGE_SIZE,
		search
	};
};

export const actions: Actions = {
	add: async ({ request, locals }) => {
		const form = await request.formData();
		const email = z.email().safeParse(String(form.get('email') ?? '').toLowerCase().trim());
		if (!email.success) return fail(400, { message: 'That doesn’t look like an email address.' });

		// Manually added subscribers are treated as already-consented.
		const { error } = await locals.supabase
			.from('subscribers')
			.upsert(
				{ email: email.data, status: 'active', confirmed_at: new Date().toISOString() },
				{ onConflict: 'email', ignoreDuplicates: true }
			);
		if (error) return fail(500, { message: 'Adding the subscriber failed.' });
		return { message: `Added ${email.data}.` };
	},

	remove: async ({ request, locals }) => {
		const form = await request.formData();
		const id = z.uuid().safeParse(String(form.get('id') ?? ''));
		if (!id.success) return fail(400, { message: 'Bad subscriber id.' });

		const { error } = await locals.supabase
			.from('subscribers')
			.update({ status: 'unsubscribed' })
			.eq('id', id.data);
		if (error) return fail(500, { message: 'Removing the subscriber failed.' });
		return { message: 'Subscriber unsubscribed.' };
	},

	import: async ({ request, locals }) => {
		const form = await request.formData();
		const file = form.get('file');
		if (!(file instanceof File) || file.size === 0) {
			return fail(400, { message: 'Choose a CSV file first.' });
		}
		if (file.size > 5 * 1024 * 1024) {
			return fail(400, { message: 'That file is larger than 5MB.' });
		}

		const text = await file.text();
		const emails = new Set<string>();
		for (const line of text.split(/\r?\n/)) {
			for (const cell of line.split(',')) {
				const candidate = cell.trim().replace(/^["']|["']$/g, '').toLowerCase();
				if (z.email().safeParse(candidate).success) emails.add(candidate);
			}
		}
		if (emails.size === 0) {
			return fail(400, { message: 'No email addresses found in that file.' });
		}

		// Imported lists are assumed already-consented (e.g. exported from
		// Substack). Existing rows are left untouched.
		const rows = [...emails].map((email) => ({
			email,
			status: 'active',
			confirmed_at: new Date().toISOString()
		}));
		const { error } = await locals.supabase
			.from('subscribers')
			.upsert(rows, { onConflict: 'email', ignoreDuplicates: true });
		if (error) {
			console.error('import failed', error);
			return fail(500, { message: 'Importing failed partway. Try the file again — duplicates are skipped.' });
		}
		return { message: `Imported ${emails.size} address${emails.size === 1 ? '' : 'es'} (duplicates skipped).` };
	}
};
