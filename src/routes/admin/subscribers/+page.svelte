<script lang="ts">
	import { enhance } from '$app/forms';
	import config from '../../../../newsletter.config';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const totalPages = $derived(Math.max(1, Math.ceil(data.total / data.pageSize)));
	const statusColors: Record<string, string> = {
		active: 'bg-green-100 text-green-800',
		pending: 'bg-amber-100 text-amber-800',
		unsubscribed: 'bg-gray-100 text-gray-600',
		bounced: 'bg-red-100 text-red-700',
		complained: 'bg-red-100 text-red-700'
	};
</script>

<svelte:head>
	<title>Subscribers — {config.name}</title>
</svelte:head>

<main class="mx-auto max-w-5xl p-6">
	<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
		<h1 class="text-2xl font-bold">Subscribers <span class="text-base font-normal text-gray-500">({data.total})</span></h1>
		<a
			href="/admin/subscribers/export"
			class="rounded border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50"
			download
		>
			Export CSV
		</a>
	</div>

	{#if form?.message}
		<p class="mb-4 rounded bg-blue-50 p-3 text-sm text-blue-800">{form.message}</p>
	{/if}

	<div class="mb-6 grid gap-4 sm:grid-cols-3">
		<form method="GET" class="flex gap-2 sm:col-span-1">
			<input
				type="search"
				name="q"
				value={data.search}
				placeholder="Search email…"
				class="w-full rounded border border-gray-300 px-3 py-1.5 text-sm"
			/>
			<button type="submit" class="rounded border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50">Search</button>
		</form>
		<form method="POST" action="?/add" use:enhance class="flex gap-2 sm:col-span-1">
			<input
				type="email"
				name="email"
				required
				placeholder="Add email manually…"
				class="w-full rounded border border-gray-300 px-3 py-1.5 text-sm"
			/>
			<button type="submit" class="rounded px-3 py-1.5 text-sm font-medium text-white" style="background-color: {config.accentColor}">Add</button>
		</form>
		<form method="POST" action="?/import" use:enhance enctype="multipart/form-data" class="flex gap-2 sm:col-span-1">
			<input type="file" name="file" accept=".csv,text/csv,text/plain" required class="w-full text-sm" />
			<button type="submit" class="rounded border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50">Import CSV</button>
		</form>
	</div>

	<div class="overflow-x-auto rounded-lg border border-gray-200 bg-white">
		<table class="w-full text-left text-sm">
			<thead class="border-b border-gray-200 text-gray-500">
				<tr>
					<th class="px-4 py-2 font-medium">Email</th>
					<th class="px-4 py-2 font-medium">Status</th>
					<th class="px-4 py-2 font-medium">Joined</th>
					<th class="px-4 py-2"></th>
				</tr>
			</thead>
			<tbody class="divide-y divide-gray-100">
				{#each data.subscribers as subscriber (subscriber.id)}
					<tr>
						<td class="px-4 py-2">{subscriber.email}</td>
						<td class="px-4 py-2">
							<span class="rounded-full px-2 py-0.5 text-xs {statusColors[subscriber.status] ?? ''}">{subscriber.status}</span>
						</td>
						<td class="px-4 py-2 text-gray-500">{new Date(subscriber.created_at).toLocaleDateString()}</td>
						<td class="px-4 py-2 text-right">
							{#if subscriber.status === 'active' || subscriber.status === 'pending'}
								<form method="POST" action="?/remove" use:enhance class="inline">
									<input type="hidden" name="id" value={subscriber.id} />
									<button type="submit" class="text-xs text-red-600 hover:underline">Unsubscribe</button>
								</form>
							{/if}
						</td>
					</tr>
				{:else}
					<tr><td colspan="4" class="px-4 py-8 text-center text-gray-500">No subscribers{data.search ? ' matching that search' : ' yet'}.</td></tr>
				{/each}
			</tbody>
		</table>
	</div>

	{#if totalPages > 1}
		<div class="mt-4 flex items-center justify-center gap-2 text-sm">
			{#if data.page > 1}
				<a class="rounded border border-gray-300 px-3 py-1 hover:bg-gray-50" href="?q={data.search}&page={data.page - 1}">Previous</a>
			{/if}
			<span class="text-gray-500">Page {data.page} of {totalPages}</span>
			{#if data.page < totalPages}
				<a class="rounded border border-gray-300 px-3 py-1 hover:bg-gray-50" href="?q={data.search}&page={data.page + 1}">Next</a>
			{/if}
		</div>
	{/if}

	<p class="mt-6 text-xs text-gray-400">
		Manually added or imported addresses are marked active immediately — only import people who already
		agreed to receive your emails.
	</p>
</main>
