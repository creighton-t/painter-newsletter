import { createServerClient } from '@supabase/ssr';
import { json, redirect, type Handle } from '@sveltejs/kit';
import { requireEnv } from '$lib/server/env';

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
		event.locals.user = user;
	}

	if (event.url.pathname.startsWith('/admin')) {
		const user = await event.locals.getUser();
		if (!user && event.url.pathname !== '/admin/login') {
			redirect(303, '/admin/login');
		}
		if (user && event.url.pathname === '/admin/login') {
			redirect(303, '/admin');
		}
		event.locals.user = user;
	}

	return resolve(event, {
		filterSerializedResponseHeaders: (name) => name === 'content-range' || name === 'x-supabase-api-version'
	});
};
