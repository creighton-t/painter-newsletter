import { describe, expect, it, vi } from 'vitest';

vi.mock('./env', () => ({ requireEnv: () => 'test-secret' }));

import { issueCheck, MAX_AGE_MS, MIN_AGE_MS, verifyCheck } from './signup-check';

describe('signup check', () => {
	const now = 1_800_000_000_000;
	const email = 'person@example.com';
	const token = issueCheck(email, now);

	it('accepts a token that comes back after a human pause', () => {
		expect(verifyCheck(email, token, now + MIN_AGE_MS)).toBe('ok');
		expect(verifyCheck(email, token, now + MAX_AGE_MS)).toBe('ok');
	});

	it('rejects a token that comes back too fast or too late', () => {
		expect(verifyCheck(email, token, now + MIN_AGE_MS - 1)).toBe('too-fast');
		expect(verifyCheck(email, token, now + MAX_AGE_MS + 1)).toBe('expired');
	});

	it('rejects a token for another address, a changed time, and garbage', () => {
		const later = now + 5_000;
		expect(verifyCheck('other@example.com', token, later)).toBe('invalid');
		expect(verifyCheck(email, token.replace(String(now), String(now + 1)), later)).toBe('invalid');
		expect(verifyCheck(email, '', later)).toBe('invalid');
		expect(verifyCheck(email, `${now}.`, later)).toBe('invalid');
		expect(verifyCheck(email, 'not a token', later)).toBe('invalid');
	});
});
