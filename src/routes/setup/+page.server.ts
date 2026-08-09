import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { missingEnvVars } from '$lib/server/env';
import { resend } from '$lib/server/resend';
import { supabaseAdmin } from '$lib/server/supabase';
import config from '../../../newsletter.config';
import type { Actions, PageServerLoad } from './$types';

export interface Check {
	name: string;
	ok: boolean;
	detail: string;
	fix?: string;
}

const TABLES = ['subscribers', 'campaigns', 'sends', 'assets', 'settings'];

/**
 * First-run diagnostics. Public on purpose (it must work before the admin
 * account exists) and reveals only pass/fail status, never secrets.
 */
export const load: PageServerLoad = async () => {
	const checks: Check[] = [];
	let adminExists = false;

	// 1. Environment variables
	const missing = missingEnvVars();
	checks.push({
		name: 'Environment variables',
		ok: missing.length === 0,
		detail: missing.length === 0 ? 'All required variables are set.' : `Missing: ${missing.join(', ')}`,
		fix:
			missing.length > 0
				? 'Add the missing variables in Vercel under Project Settings → Environment Variables (values come from Supabase and Resend — see the README), then redeploy.'
				: undefined
	});

	if (missing.some((v) => v.startsWith('SUPABASE'))) {
		checks.push({
			name: 'Database, storage, and admin account',
			ok: false,
			detail: 'Skipped — fix the Supabase environment variables first.'
		});
	} else {
		// 2. Database tables
		try {
			const db = supabaseAdmin();
			const missingTables: string[] = [];
			for (const table of TABLES) {
				const { error } = await db.from(table).select('*', { head: true, count: 'exact' }).limit(1);
				if (error) missingTables.push(table);
			}
			checks.push({
				name: 'Database tables',
				ok: missingTables.length === 0,
				detail:
					missingTables.length === 0
						? 'All tables exist.'
						: `Missing or unreadable: ${missingTables.join(', ')}`,
				fix:
					missingTables.length > 0
						? 'Open your Supabase project → SQL Editor, paste the contents of supabase/migrations/0001_init.sql and run it, then do the same with 0002_send_pipeline.sql.'
						: undefined
			});

			// 3. Queue-claim function (migration 0002)
			const { error: fnError } = await db.rpc('claim_queued_sends', {
				p_campaign_id: '00000000-0000-0000-0000-000000000000',
				p_limit: 0
			});
			checks.push({
				name: 'Send-queue function',
				ok: !fnError,
				detail: fnError ? 'The claim_queued_sends function is missing.' : 'Ready.',
				fix: fnError
					? 'Run supabase/migrations/0002_send_pipeline.sql in the Supabase SQL Editor.'
					: undefined
			});

			// 4. Storage bucket
			const { data: bucket, error: bucketError } = await db.storage.getBucket('post-images');
			checks.push({
				name: 'Image storage bucket',
				ok: !!bucket && !bucketError,
				detail: bucket ? `Bucket “post-images” exists${bucket.public ? ' and is public' : ''}.` : 'Bucket “post-images” not found.',
				fix: !bucket
					? 'Run supabase/migrations/0001_init.sql (it creates the bucket), or create a public bucket named post-images under Storage in Supabase.'
					: undefined
			});

			// 5. Admin account
			const { data: users, error: usersError } = await db.auth.admin.listUsers({ page: 1, perPage: 1 });
			adminExists = !usersError && (users?.users.length ?? 0) > 0;
			checks.push({
				name: 'Admin account',
				ok: adminExists,
				detail: adminExists
					? 'Admin account exists.'
					: 'No admin account yet — create one below.',
				fix: undefined
			});
		} catch (error) {
			checks.push({
				name: 'Supabase connection',
				ok: false,
				detail: error instanceof Error ? error.message : 'Could not reach Supabase.',
				fix: 'Double-check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
			});
		}
	}

	// 6. Resend connectivity + domain
	if (missing.includes('RESEND_API_KEY')) {
		checks.push({ name: 'Resend', ok: false, detail: 'Skipped — set RESEND_API_KEY first.' });
	} else {
		try {
			const { data, error } = await resend().domains.list();
			if (error) {
				checks.push({
					name: 'Resend',
					ok: false,
					detail: `Resend answered with an error: ${error.message}`,
					fix: 'Check RESEND_API_KEY. If you created a “sending access” key, make a full-access key instead so this check (and webhooks setup) can work.'
				});
			} else {
				const domain = config.fromEmail.split('@')[1]?.toLowerCase();
				const match = data?.data?.find((d) => d.name.toLowerCase() === domain);
				checks.push({
					name: 'Resend sending domain',
					ok: !!match && match.status === 'verified',
					detail: match
						? `Domain ${domain} is ${match.status}.`
						: `Domain ${domain} (from newsletter.config.ts fromEmail) is not in your Resend account.`,
					fix:
						!match || match.status !== 'verified'
							? 'In Resend → Domains, add and verify the domain you send from. Verification means adding a few DNS records where your domain is hosted — the README walks through it.'
							: undefined
				});
			}
		} catch (error) {
			checks.push({
				name: 'Resend',
				ok: false,
				detail: error instanceof Error ? error.message : 'Could not reach Resend.',
				fix: 'Check RESEND_API_KEY.'
			});
		}
	}

	const allOk = checks.every((check) => check.ok);
	return { checks, adminExists, allOk, canCreateAdmin: !adminExists && !missing.some((v) => v.startsWith('SUPABASE')) };
};

const CreateAdmin = z.object({
	email: z.email('Enter a valid email address.'),
	password: z.string().min(10, 'Use at least 10 characters.')
});

export const actions: Actions = {
	createAdmin: async ({ request }) => {
		const form = await request.formData();
		const parsed = CreateAdmin.safeParse({
			email: String(form.get('email') ?? '').trim(),
			password: String(form.get('password') ?? '')
		});
		if (!parsed.success) {
			return fail(400, { message: parsed.error.issues[0]?.message ?? 'Invalid input.' });
		}

		const db = supabaseAdmin();
		// Single-user tool: only the very first account can be created here.
		const { data: users, error: listError } = await db.auth.admin.listUsers({ page: 1, perPage: 1 });
		if (listError) return fail(500, { message: 'Could not check existing accounts.' });
		if ((users?.users.length ?? 0) > 0) {
			return fail(409, { message: 'An admin account already exists. Log in at /admin/login.' });
		}

		const { error } = await db.auth.admin.createUser({
			email: parsed.data.email,
			password: parsed.data.password,
			email_confirm: true
		});
		if (error) return fail(500, { message: `Creating the account failed: ${error.message}` });

		return { message: 'Admin account created. You can log in now at /admin/login.' };
	}
};
