import { createServerClient } from '@supabase/ssr';
import { error, json, redirect, type Handle } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { requireEnv } from '$lib/server/env';
import type { User } from '@supabase/supabase-js';

/**
 * When the Supabase project is shared with another app that has its own
 * users (e.g. a storefront), ADMIN_EMAIL pins the newsletter admin to one
 * account. Unset = any authenticated user (fine for a dedicated project).
 */
function isAdmin(user: User): boolean {
	const adminEmail = env.ADMIN_EMAIL?.trim().toLowerCase();
	if (!adminEmail) return true;
	return user.email?.toLowerCase() === adminEmail;
}

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.supabase = createServerClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_ANON_KEY'), {
		cookies: {
			getAll: () => event.cookies.getAll(),
			setAll: (cookies) => {
				for (const { name, value, options } of cookies) {
					event.cookies.set(name, value, { ...options, path: '/' });
				}
			}
		}
	});

	event.locals.getUser = async () => {
		// getUser() validates the JWT against Supabase; never trust getSession() alone.
		const {
			data: { user }
		} = await event.locals.supabase.auth.getUser();
		return user;
	};

	if (event.url.pathname.startsWith('/api/admin')) {
		const user = await event.locals.getUser();
		if (!user) {
			return json({ ok: false, message: 'Not logged in.' }, { status: 401 });
		}
		if (!isAdmin(user)) {
			return json({ ok: false, message: 'This account is not the newsletter admin.' }, { status: 403 });
		}
		event.locals.user = user;
	}

	if (event.url.pathname.startsWith('/admin')) {
		const user = await event.locals.getUser();
		if (!user && event.url.pathname !== '/admin/login') {
			redirect(303, '/admin/login');
		}
		if (user && !isAdmin(user) && event.url.pathname !== '/admin/login') {
			error(403, 'This account is not the newsletter admin. Log in with the ADMIN_EMAIL account.');
		}
		// Non-admin accounts stay on the login page so they can switch accounts.
		if (user && isAdmin(user) && event.url.pathname === '/admin/login') {
			redirect(303, '/admin');
		}
		event.locals.user = user;
	}

	return resolve(event, {
		filterSerializedResponseHeaders: (name) => name === 'content-range' || name === 'x-supabase-api-version'
	});
};
