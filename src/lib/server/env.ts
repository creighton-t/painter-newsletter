import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';

const REQUIRED = [
	'SUPABASE_URL',
	'SUPABASE_ANON_KEY',
	'SUPABASE_SERVICE_ROLE_KEY',
	'RESEND_API_KEY',
	'RESEND_WEBHOOK_SECRET',
	'CRON_SECRET'
] as const;

type RequiredKey = (typeof REQUIRED)[number];

/**
 * Read a required secret, failing with a message that tells the deployer
 * exactly which variable is missing instead of a stack trace.
 */
export function requireEnv(key: RequiredKey): string {
	const value = env[key];
	if (!value) {
		throw new Error(
			`Missing environment variable ${key}. ` +
				`Add it in Vercel under Project Settings -> Environment Variables ` +
				`(or in your local .env file), then redeploy. See .env.example.`
		);
	}
	return value;
}

/** The deployed app URL, no trailing slash. */
export function appUrl(): string {
	const value = publicEnv.PUBLIC_APP_URL;
	if (!value) {
		throw new Error(
			'Missing environment variable PUBLIC_APP_URL. Set it to the URL of this deployment, e.g. https://your-newsletter.vercel.app'
		);
	}
	return value.replace(/\/+$/, '');
}

/** Which required vars are missing — used by the /setup diagnostics page. */
export function missingEnvVars(): string[] {
	const missing: string[] = REQUIRED.filter((key) => !env[key]);
	if (!publicEnv.PUBLIC_APP_URL) missing.push('PUBLIC_APP_URL');
	return missing;
}
