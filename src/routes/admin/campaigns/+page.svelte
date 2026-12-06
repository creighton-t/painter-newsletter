<script lang="ts">
	import { enhance } from '$app/forms';
	import config from '../../../../newsletter.config';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	function statLine(id: string): string {
		const s = data.stats[id];
		if (!s) return '';
		const parts: string[] = [];
		if (s.queued) parts.push(`${s.queued} queued`);
		if (s.delivered) parts.push(`${s.delivered} delivered`);
		else if (s.sent) parts.push(`${s.sent} sent`);
		if (s.bounced) parts.push(`${s.bounced} bounced`);
		if (s.complained) parts.push(`${s.complained} complaints`);
		if (s.failed) parts.push(`${s.failed} failed`);
		return parts.join(' · ');
	}
</script>

<svelte:head>
	<title>Campaigns — {config.name}</title>
</svelte:head>

<main class="mx-auto max-w-5xl p-6">
	<div class="mb-6 flex items-center justify-between">
		<h1 class="text-2xl font-bold">Campaigns</h1>
		<a href="/admin/compose" class="rounded px-3 py-1.5 text-sm font-medium text-white" style="background-color: {config.accentColor}">New post</a>
	</div>

	{#if form?.message}
		<p class="mb-4 rounded bg-blue-50 p-3 text-sm text-blue-800">{form.message}</p>
	{/if}

	{#if data.campaigns.length === 0}
		<p class="rounded border border-dashed border-gray-300 p-8 text-center text-gray-500">No campaigns yet.</p>
	{:else}
		<ul class="divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white">
			{#each data.campaigns as campaign (campaign.id)}
				<li class="flex items-center gap-4 p-4">
					<div class="min-w-0 flex-1">
						<a href="/admin/compose/{campaign.id}" class="font-medium hover:underline">
							{campaign.subject || '(no subject)'}
						</a>
						<div class="mt-0.5 text-sm text-gray-500">
							{campaign.status === 'draft'
								? `Draft · edited ${new Date(campaign.updated_at).toLocaleString()}`
								: `${campaign.status}${campaign.sent_at ? ` · ${new Date(campaign.sent_at).toLocaleString()}` : ''}${campaign.recipient_count ? ` · ${campaign.recipient_count} recipients` : ''}`}
							{#if statLine(campaign.id)}
								<span class="text-gray-400"> — {statLine(campaign.id)}</span>
							{/if}
						</div>
					</div>
					{#if data.archive[campaign.id]}
						{@const post = data.archive[campaign.id]}
						{#if post.hidden}
							<span class="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600">Hidden from archive</span>
						{/if}
						<a href={post.path} target="_blank" rel="noopener" class="text-sm text-gray-600 hover:underline">
							View
						</a>
						<form method="POST" action="?/visibility" use:enhance>
							<input type="hidden" name="id" value={campaign.id} />
							<input type="hidden" name="hidden" value={post.hidden ? '0' : '1'} />
							<button type="submit" class="text-sm text-gray-600 hover:underline">
								{post.hidden ? 'Show in archive' : 'Hide from archive'}
							</button>
						</form>
					{/if}
					{#if campaign.status === 'draft'}
						<form
							method="POST"
							action="?/delete"
							use:enhance
							onsubmit={(e) => {
								if (!confirm('Delete this draft permanently?')) e.preventDefault();
							}}
						>
							<input type="hidden" name="id" value={campaign.id} />
							<button type="submit" class="text-sm text-red-600 hover:underline">Delete</button>
						</form>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</main>
