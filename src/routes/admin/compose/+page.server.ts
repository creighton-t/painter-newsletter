import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** /admin/compose always means "start a new draft". */
export const load: PageServerLoad = async ({ locals }) => {
	const { data, error: insertError } = await locals.supabase
		.from('campaigns')
		.insert({ subject: '', body_json: { type: 'doc', content: [{ type: 'paragraph' }] } })
		.select('id')
		.single();

	if (insertError || !data) {
		console.error('draft create failed', insertError);
		error(500, 'Could not create a new draft. Is the database migration applied?');
	}

	redirect(303, `/admin/compose/${data.id}`);
};
