import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { getSendSettings } from '$lib/server/settings';
import config from '../../../../newsletter.config';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const settings = await getSendSettings(locals.supabase);
	return {
		settings,
		defaults: { fromName: config.fromName, replyTo: config.replyTo, fromEmail: config.fromEmail }
	};
};

const Input = z.object({
	fromName: z.string().max(100),
	replyTo: z.email().or(z.literal(''))
});

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const form = await request.formData();
		const parsed = Input.safeParse({
			fromName: String(form.get('fromName') ?? '').trim(),
			replyTo: String(form.get('replyTo') ?? '').trim()
		});
		if (!parsed.success) {
			return fail(400, { message: 'Reply-to must be a valid email address (or blank to use the config value).' });
		}

		const rows = [
			{ key: 'fromName', value: parsed.data.fromName, updated_at: new Date().toISOString() },
			{ key: 'replyTo', value: parsed.data.replyTo, updated_at: new Date().toISOString() }
		];
		const { error } = await locals.supabase.from('settings').upsert(rows, { onConflict: 'key' });
		if (error) {
			console.error('settings save failed', error);
			return fail(500, { message: 'Saving settings failed.' });
		}
		return { message: 'Settings saved. They apply to the next send.' };
	}
};
