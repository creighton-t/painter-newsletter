import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';

const Patch = z.object({
	subject: z.string().max(300).optional(),
	body_json: z.looseObject({ type: z.literal('doc') }).optional()
});

/** Autosave endpoint. Only drafts are editable. */
export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	const id = z.uuid().safeParse(params.id);
	if (!id.success) return json({ ok: false, message: 'Bad campaign id.' }, { status: 400 });

	const parsed = Patch.safeParse(await request.json().catch(() => null));
	if (!parsed.success || (parsed.data.subject === undefined && parsed.data.body_json === undefined)) {
		return json({ ok: false, message: 'Nothing to save.' }, { status: 400 });
	}

	const { data, error } = await locals.supabase
		.from('campaigns')
		.update({ ...parsed.data, updated_at: new Date().toISOString() })
		.eq('id', id.data)
		.eq('status', 'draft')
		.select('id, updated_at')
		.maybeSingle();

	if (error) {
		console.error('campaign autosave failed', error);
		return json({ ok: false, message: 'Saving failed. Your latest changes are not stored.' }, { status: 500 });
	}
	if (!data) {
		return json({ ok: false, message: 'This campaign is no longer a draft, so it can’t be edited.' }, { status: 409 });
	}
	return json({ ok: true, updated_at: data.updated_at });
};
