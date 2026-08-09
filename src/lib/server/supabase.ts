import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { requireEnv } from './env';

let serviceClient: SupabaseClient | null = null;

/**
 * Service-role client for server-side use only (public endpoints, cron,
 * webhooks). Bypasses RLS — never expose to the browser.
 */
export function supabaseAdmin(): SupabaseClient {
	if (!serviceClient) {
		serviceClient = createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
			auth: { persistSession: false, autoRefreshToken: false }
		});
	}
	return serviceClient;
}
