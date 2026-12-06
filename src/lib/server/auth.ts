import { env } from '$env/dynamic/private';
import type { User } from '@supabase/supabase-js';

/**
 * When the Supabase project is shared with another app that has its own
 * users (e.g. a storefront), ADMIN_EMAIL pins the newsletter admin to one
 * account. Unset = any authenticated user (fine for a dedicated project).
 */
export function isAdmin(user: User): boolean {
	const adminEmail = env.ADMIN_EMAIL?.trim().toLowerCase();
	if (!adminEmail) return true;
	return user.email?.toLowerCase() === adminEmail;
}
