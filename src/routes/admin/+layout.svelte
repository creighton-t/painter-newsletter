<script lang="ts">
	import { page } from '$app/state';
	import config from '../../../newsletter.config';

	let { children } = $props();

	const isLogin = $derived(page.url.pathname === '/admin/login');
	const links = [
		['/admin', 'Dashboard'],
		['/admin/subscribers', 'Subscribers'],
		['/admin/campaigns', 'Campaigns'],
		['/admin/settings', 'Settings']
	] as const;
</script>

{#if isLogin}
	{@render children()}
{:else}
	<div class="min-h-screen bg-gray-50" style="--accent: {config.accentColor}">
		<nav class="border-b border-gray-200 bg-white">
			<div class="mx-auto flex max-w-5xl flex-wrap items-center gap-1 px-4 py-2">
				<span class="mr-4 font-semibold">{config.name}</span>
				{#each links as [href, label] (href)}
					<a
						{href}
						class="rounded px-3 py-1.5 text-sm {page.url.pathname === href
							? 'bg-gray-900 text-white'
							: 'text-gray-600 hover:bg-gray-100'}"
					>
						{label}
					</a>
				{/each}
				{#if config.publicArchive}
					<a
						href="/archive"
						target="_blank"
						rel="noopener"
						class="rounded px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100"
					>
						Public archive ↗
					</a>
				{/if}
				<a
					href="/admin/compose"
					class="ml-auto rounded px-3 py-1.5 text-sm font-medium text-white"
					style="background-color: {config.accentColor}"
				>
					New post
				</a>
				<form method="POST" action="/admin/logout">
					<button type="submit" class="rounded px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100">
						Log out
					</button>
				</form>
			</div>
		</nav>
		{@render children()}
	</div>
{/if}
