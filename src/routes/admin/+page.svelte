<script lang="ts">
	import config from '../../../newsletter.config';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const cards = $derived([
		['Active subscribers', data.counts.active],
		['Pending confirmation', data.counts.pending],
		['Unsubscribed', data.counts.unsubscribed],
		['Bounced / complained', data.counts.bounced + data.counts.complained]
	] as const);
</script>

<svelte:head>
	<title>Dashboard — {config.name}</title>
</svelte:head>

<main class="mx-auto max-w-5xl p-6">
	<h1 class="mb-6 text-2xl font-bold">Dashboard</h1>

	<div class="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
		{#each cards as [label, value] (label)}
			<div class="rounded-lg border border-gray-200 bg-white p-4">
				<div class="text-3xl font-bold">{value}</div>
				<div class="mt-1 text-sm text-gray-500">{label}</div>
			</div>
		{/each}
	</div>

	<h2 class="mb-3 text-lg font-semibold">Recent posts</h2>
	{#if data.recent.length === 0}
		<p class="rounded border border-dashed border-gray-300 p-6 text-center text-gray-500">
			Nothing yet. <a href="/admin/compose" class="underline" style="color: {config.accentColor}">Write your first post</a>.
		</p>
	{:else}
		<ul class="divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white">
			{#each data.recent as campaign (campaign.id)}
				<li>
					<a href="/admin/compose/{campaign.id}" class="flex items-center justify-between gap-4 p-4 hover:bg-gray-50">
						<span class="truncate font-medium">{campaign.subject || '(no subject)'}</span>
						<span class="shrink-0 text-sm text-gray-500">
							{campaign.status}{campaign.recipient_count ? ` · ${campaign.recipient_count} recipients` : ''}
						</span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</main>
