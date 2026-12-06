import { error, redirect } from '@sveltejs/kit';
import { excerpt, firstImage, postSlug } from '$lib/archive';
import { renderWeb } from '$lib/render/web';
import { findPostBySlug, getHiddenIds, PUBLIC_STATUSES } from '$lib/server/archive';
import { isAdmin } from '$lib/server/auth';
import { appUrl } from '$lib/server/env';
import { supabaseAdmin } from '$lib/server/supabase';
import config from '../../../../newsletter.config';
import type { PageServerLoad } from './$types';

/**
 * Public web version of one post: the target of the "View in browser" link
 * and of each archive entry.
 */
export const load: PageServerLoad = async ({ params, locals }) => {
	if (!config.publicArchive) error(404, 'Not found');

	const db = supabaseAdmin();
	const post = await findPostBySlug(db, params.slug);
	if (!post) error(404, 'Post not found');

	// Drafts (and failed sends) are not public. The logged-in admin can still
	// open them, which is what makes the link in a test email work.
	const isPublic = (PUBLIC_STATUSES as readonly string[]).includes(post.status);
	if (!isPublic) {
		const user = await locals.getUser();
		if (!user || !isAdmin(user)) error(404, 'Post not found');
	}

	// One canonical URL per post, whatever words precede the id fragment.
	const slug = postSlug(post);
	if (params.slug !== slug) redirect(isPublic ? 308 : 307, `/p/${slug}`);

	const hidden = isPublic && (await getHiddenIds(db)).has(post.id);

	return {
		subject: post.subject || '(no subject)',
		date: post.sent_at ?? post.created_at,
		html: renderWeb(post.body_json),
		description: excerpt(post.body_json, 160),
		image: firstImage(post.body_json, 1600),
		url: `${appUrl()}/p/${slug}`,
		preview: !isPublic,
		noindex: !isPublic || hidden
	};
};
