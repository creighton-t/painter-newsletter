<script lang="ts">
	import { enhance } from '$app/forms';
	import config from '../../../newsletter.config';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>Setup — {config.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="mx-auto max-w-2xl p-6">
	<h1 class="mb-2 text-2xl font-bold">Setup check</h1>
	<p class="mb-6 text-gray-600">
		This page checks that everything your newsletter needs is connected. Reload it after each fix.
	</p>

	{#if data.allOk}
		<p class="mb-6 rounded bg-green-50 p-4 text-green-800">
			<strong>Everything looks good.</strong>
			Head to <a href="/admin" class="underline">the admin area</a> and write your first post — and paste the
			signup form into your website (see docs/embed.md).
		</p>
	{/if}

	<ul class="mb-8 flex flex-col gap-3">
		{#each data.checks as check (check.name)}
			<li class="rounded-lg border p-4 {check.ok ? 'border-green-200 bg-green-50' : 'border-amber-300 bg-amber-50'}">
				<div class="flex items-center gap-2 font-medium">
					<span>{check.ok ? '✅' : '⚠️'}</span>
					{check.name}
				</div>
				<p class="mt-1 text-sm text-gray-700">{check.detail}</p>
				{#if check.fix}
					<p class="mt-2 text-sm text-gray-800"><strong>How to fix:</strong> {check.fix}</p>
				{/if}
			</li>
		{/each}
	</ul>

	{#if data.canCreateAdmin}
		<div class="rounded-lg border border-gray-200 bg-white p-6">
			<h2 class="mb-1 text-lg font-semibold">Create your admin account</h2>
			<p class="mb-4 text-sm text-gray-600">
				This is the account you'll use to write and send posts. Only the first account can ever be
				created here.
			</p>
			{#if form?.message}
				<p class="mb-4 rounded bg-blue-50 p-3 text-sm text-blue-800">{form.message}</p>
			{/if}
			<form method="POST" action="?/createAdmin" use:enhance class="flex flex-col gap-3">
				<input name="email" type="email" required placeholder="you@example.com" class="rounded border border-gray-300 px-3 py-2" />
				<input name="password" type="password" required minlength="10" placeholder="Password (10+ characters)" class="rounded border border-gray-300 px-3 py-2" />
				<button type="submit" class="self-start rounded px-4 py-2 font-medium text-white" style="background-color: {config.accentColor}">
					Create account
				</button>
			</form>
		</div>
	{:else if form?.message}
		<p class="rounded bg-blue-50 p-3 text-sm text-blue-800">{form.message}</p>
	{/if}
</main>
