<script lang="ts">
	import { enhance } from '$app/forms';
	import config from '../../../../newsletter.config';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>Settings — {config.name}</title>
</svelte:head>

<main class="mx-auto max-w-xl p-6">
	<h1 class="mb-6 text-2xl font-bold">Settings</h1>

	{#if form?.message}
		<p class="mb-4 rounded bg-blue-50 p-3 text-sm text-blue-800">{form.message}</p>
	{/if}

	<form method="POST" use:enhance class="flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-6">
		<label class="flex flex-col gap-1 text-sm font-medium">
			Sender name
			<input
				name="fromName"
				type="text"
				value={data.settings.fromName}
				placeholder={data.defaults.fromName}
				class="rounded border border-gray-300 px-3 py-2 text-base font-normal"
			/>
			<span class="font-normal text-gray-500">Shown as the “From” name in inboxes.</span>
		</label>
		<label class="flex flex-col gap-1 text-sm font-medium">
			Reply-to address
			<input
				name="replyTo"
				type="email"
				value={data.settings.replyTo}
				placeholder={data.defaults.replyTo}
				class="rounded border border-gray-300 px-3 py-2 text-base font-normal"
			/>
			<span class="font-normal text-gray-500">Where subscriber replies land.</span>
		</label>
		<button type="submit" class="self-start rounded px-4 py-2 font-medium text-white" style="background-color: {config.accentColor}">
			Save
		</button>
	</form>

	<div class="mt-6 rounded-lg border border-gray-200 bg-white p-6 text-sm text-gray-600">
		<h2 class="mb-2 font-semibold text-gray-900">From the config file</h2>
		<p>
			Sending address: <strong>{data.defaults.fromEmail}</strong><br />
			Everything else (name, colors, logo, site URL) lives in
			<code class="rounded bg-gray-100 px-1">newsletter.config.ts</code> and changes with a redeploy.
		</p>
	</div>
</main>
