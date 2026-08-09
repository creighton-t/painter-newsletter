export function escapeHtml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}

/** Escape a URL for use in an href/src attribute; rejects javascript: etc. */
export function safeUrl(value: string): string {
	const trimmed = value.trim();
	if (!trimmed) return '';
	if (/^(https?:|mailto:)/i.test(trimmed)) return escapeHtml(trimmed);
	if (trimmed.startsWith('{{')) return trimmed; // template placeholder (unsubscribe URL)
	return '';
}
