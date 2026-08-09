/**
 * Per-IP sliding-window rate limiter. In-memory, so on serverless it is
 * best-effort per instance — real abuse protection comes from the honeypot
 * and double opt-in. Good enough to blunt naive scripts.
 */
const hits = new Map<string, number[]>();

export function rateLimited(ip: string, limit = 5, windowMs = 60_000): boolean {
	const now = Date.now();
	const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
	if (recent.length >= limit) {
		hits.set(ip, recent);
		return true;
	}
	recent.push(now);
	hits.set(ip, recent);
	// Keep the map from growing unboundedly on long-lived instances.
	if (hits.size > 10_000) {
		for (const [key, times] of hits) {
			if (times.every((t) => now - t >= windowMs)) hits.delete(key);
		}
	}
	return false;
}
