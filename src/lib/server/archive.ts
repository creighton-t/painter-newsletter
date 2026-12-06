import type { SupabaseClient } from '@supabase/supabase-js';
import { postSlug, slugIdFragment } from '$lib/archive';
import type { Campaign } from '$lib/types';

/**
 * Which posts are hidden from the public archive list. Stored as a JSON
 * array of campaign ids under one key in the settings table, so the archive
 * needs no extra migration. A hidden post is unlisted, not deleted: its
 * direct link (the "view in browser" link already in people's inboxes)
 * keeps working, but it is left out of /archive and marked noindex.
 */
const HIDDEN_KEY = 'archiveHidden';

/** Statuses whose post page is public. Emails carrying the link start going
 * out while a campaign is still queued/sending, so those count too. */
export const PUBLIC_STATUSES = ['queued', 'sending', 'sent'] as const;

export async function getHiddenIds(db: SupabaseClient): Promise<Set<string>> {
	const { data } = await db.from('settings').select('value').eq('key', HIDDEN_KEY).maybeSingle();
	if (!data?.value) return new Set();
	try {
		const parsed: unknown = JSON.parse(data.value);
		return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []);
	} catch {
		return new Set();
	}
}

export async function setHidden(db: SupabaseClient, id: string, hidden: boolean): Promise<boolean> {
	const ids = await getHiddenIds(db);
	if (hidden) ids.add(id);
	else ids.delete(id);
	const { error } = await db
		.from('settings')
		.upsert(
			{ key: HIDDEN_KEY, value: JSON.stringify([...ids]), updated_at: new Date().toISOString() },
			{ onConflict: 'key' }
		);
	if (error) console.error('archive visibility save failed', error);
	return !error;
}

export type ArchivePost = Pick<Campaign, 'id' | 'subject' | 'body_json' | 'status' | 'sent_at' | 'created_at'>;

const POST_COLUMNS = 'id, subject, body_json, status, sent_at, created_at';

/** Sent posts for the archive list, newest first, minus hidden ones. */
export async function listArchivePosts(db: SupabaseClient, limit = 200): Promise<ArchivePost[]> {
	const [{ data, error }, hidden] = await Promise.all([
		db
			.from('campaigns')
			.select(POST_COLUMNS)
			.eq('status', 'sent')
			.order('sent_at', { ascending: false })
			.limit(limit),
		getHiddenIds(db)
	]);
	if (error) {
		console.error('archive list failed', error);
		return [];
	}
	return ((data ?? []) as ArchivePost[]).filter((post) => !hidden.has(post.id));
}

/**
 * Look a post up by its slug. Only the trailing id fragment matters; it is
 * matched as a uuid range so no text cast or slug column is needed.
 */
export async function findPostBySlug(db: SupabaseClient, slug: string): Promise<ArchivePost | null> {
	const fragment = slugIdFragment(slug);
	if (!fragment) return null;
	const { data, error } = await db
		.from('campaigns')
		.select(POST_COLUMNS)
		.gte('id', `${fragment}-0000-0000-0000-000000000000`)
		.lte('id', `${fragment}-ffff-ffff-ffff-ffffffffffff`)
		.limit(5);
	if (error) {
		console.error('archive post lookup failed', error);
		return null;
	}
	const posts = (data ?? []) as ArchivePost[];
	// Two ids sharing 8 hex chars is vanishingly unlikely; if it ever
	// happens, the full slug settles it.
	return posts.find((post) => postSlug(post) === slug.toLowerCase()) ?? posts[0] ?? null;
}
