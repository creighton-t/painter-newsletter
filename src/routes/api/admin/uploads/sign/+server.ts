import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { supabaseAdmin } from '$lib/server/supabase';
import type { RequestHandler } from './$types';

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

const Input = z.object({
	filename: z.string().min(1).max(300),
	contentType: z.string().regex(/^image\//, 'Only images can be uploaded.'),
	size: z
		.number()
		.positive()
		.max(MAX_UPLOAD_BYTES, 'That image is larger than 15MB. Export a smaller copy and try again.')
});

export const POST: RequestHandler = async ({ request }) => {
	const parsed = Input.safeParse(await request.json().catch(() => null));
	if (!parsed.success) {
		return json({ ok: false, message: parsed.error.issues[0]?.message ?? 'Invalid upload request.' }, { status: 400 });
	}

	const ext = parsed.data.filename.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
	const path = `uploads/${crypto.randomUUID()}.${ext}`;

	const { data, error } = await supabaseAdmin().storage.from('post-images').createSignedUploadUrl(path);
	if (error || !data) {
		console.error('createSignedUploadUrl failed', error);
		return json(
			{ ok: false, message: 'Could not prepare the upload. Check the post-images storage bucket exists.' },
			{ status: 500 }
		);
	}

	return json({ ok: true, path: data.path, uploadUrl: data.signedUrl });
};
