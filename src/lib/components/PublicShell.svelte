<script lang="ts">
	import type { Snippet } from 'svelte';
	import config from '../../../newsletter.config';

	let { children }: { children: Snippet } = $props();

	const siteHost = new URL(config.siteUrl).hostname;
</script>

<!-- Chrome shared by the public archive list and the post pages. -->
<div class="flex min-h-screen flex-col overflow-x-clip bg-white text-gray-900" style="--accent: {config.accentColor}">
	<header class="border-b border-gray-200">
		<div class="mx-auto flex max-w-2xl items-center justify-between gap-4 px-5 py-4">
			<a href="/archive" class="flex min-w-0 items-center gap-3 font-semibold">
				{#if config.logoUrl}
					<img src={config.logoUrl} alt="" class="h-8 w-auto" />
				{/if}
				<span class="truncate">{config.name}</span>
			</a>
			<a href={config.siteUrl} class="shrink-0 text-sm text-gray-500 hover:text-gray-900 hover:underline">
				{siteHost}
			</a>
		</div>
	</header>

	<main class="mx-auto w-full max-w-2xl flex-1 px-5 py-10">
		{@render children()}
	</main>

	<footer class="border-t border-gray-200">
		<div class="mx-auto max-w-2xl px-5 py-6 text-center text-xs leading-relaxed text-gray-400">
			{config.name} · {config.fromName}<br />
			<a href={config.siteUrl} class="underline">{siteHost}</a>
		</div>
	</footer>
</div>
