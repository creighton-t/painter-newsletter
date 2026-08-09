import { Resend } from 'resend';
import { requireEnv } from './env';

let client: Resend | null = null;

export function resend(): Resend {
	if (!client) {
		client = new Resend(requireEnv('RESEND_API_KEY'));
	}
	return client;
}
