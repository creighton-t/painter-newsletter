import { createHmac, timingSafeEqual } from 'node:crypto';
import { requireEnv } from './env';

/**
 * The "one more step" check on signups. Submitting an address only gets a
 * signed, short-lived token back; the confirmation email goes out when that
 * token is returned by a second button press. Scripts that fill in a form
 * once and leave never get that far, so they can't make us email strangers.
 *
 * Stateless: the token is a timestamp plus an HMAC over it and the address,
 * so it can't be forged or reused for a different address.
 */
export const MIN_AGE_MS = 1_000;
export const MAX_AGE_MS = 30 * 60_000;

export type CheckResult = 'ok' | 'too-fast' | 'expired' | 'invalid';

function sign(email: string, issuedAt: string): Buffer {
	// Labelled so this can never collide with another use of the same secret.
	return createHmac('sha256', requireEnv('CRON_SECRET')).update(`signup-check|${issuedAt}|${email}`).digest();
}

export function issueCheck(email: string, now = Date.now()): string {
	const issuedAt = String(now);
	return `${issuedAt}.${sign(email, issuedAt).toString('base64url')}`;
}

export function verifyCheck(email: string, token: string, now = Date.now()): CheckResult {
	const match = /^(\d{13})\.([\w-]{43})$/.exec(token);
	if (!match) return 'invalid';

	const expected = sign(email, match[1]);
	const given = Buffer.from(match[2], 'base64url');
	if (given.length !== expected.length || !timingSafeEqual(given, expected)) return 'invalid';

	const age = now - Number(match[1]);
	if (age < MIN_AGE_MS) return 'too-fast';
	if (age > MAX_AGE_MS) return 'expired';
	return 'ok';
}
