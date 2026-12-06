import { error } from '@sveltejs/kit';
import { excerpt, firstImage, postPath } from '$lib/archive';
import { listArchivePosts } from '$lib/server/archive';
import { appUrl } from '$lib/server/env';
import { supabaseAdmin } from '$lib/server/supabase';
import config from '../../../newsletter.config';
import type { PageServerLoad } from './$types';

/** Public list of sent posts, newest first. */
export const load: PageServerLoad = async () => {
	if (!config.publicArchive) error(404, 'Not found');

	const posts = await listArchivePosts(supabaseAdmin());
	return {
		url: `${appUrl()}/archive`,
		posts: posts.map((post) => ({
			path: postPath(post),
			subject: post.subject,
			date: post.sent_at ?? post.created_at,
			excerpt: excerpt(post.body_json),
			image: firstImage(post.body_json, 480)
		}))
	};
};
