<script lang="ts">
	import config from '../../../../newsletter.config';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
</script>

<svelte:head>
	<title>Log in — {config.name}</title>
</svelte:head>

<main class="mx-auto flex min-h-screen max-w-sm flex-col justify-center p-6">
	<h1 class="mb-6 text-2xl font-bold">Log in</h1>

	{#if form?.error}
		<p class="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">{form.error}</p>
	{/if}

	<form method="POST" class="flex flex-col gap-4">
		<label class="flex flex-col gap-1 text-sm font-medium">
			Email
			<input
				name="email"
				type="email"
				required
				autocomplete="email"
				value={form?.email ?? ''}
				class="rounded border border-gray-300 px-3 py-2 text-base"
			/>
		</label>
		<label class="flex flex-col gap-1 text-sm font-medium">
			Password
			<input
				name="password"
				type="password"
				required
				autocomplete="current-password"
				class="rounded border border-gray-300 px-3 py-2 text-base"
			/>
		</label>
		<button
			type="submit"
			class="rounded px-4 py-2 font-medium text-white"
			style="background-color: {config.accentColor}"
		>
			Log in
		</button>
	</form>
</main>
