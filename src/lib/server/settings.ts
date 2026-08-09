import type { SupabaseClient } from '@supabase/supabase-js';
import config from '../../../newsletter.config';

export interface SendSettings {
	fromName: string;
	replyTo: string;
}

/**
 * Runtime-editable overrides (admin settings page) on top of the config file.
 * Only sender name and reply-to are editable at runtime; everything else
 * requires a config edit + redeploy on purpose.
 */
export async function getSendSettings(db: SupabaseClient): Promise<SendSettings> {
	const { data } = await db.from('settings').select('key, value').in('key', ['fromName', 'replyTo']);
	const map = Object.fromEntries((data ?? []).map((row) => [row.key, row.value]));
	return {
		fromName: map.fromName?.trim() || config.fromName,
		replyTo: map.replyTo?.trim() || config.replyTo
	};
}
