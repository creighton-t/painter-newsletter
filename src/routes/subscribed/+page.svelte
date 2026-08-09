<script lang="ts">
	import { page } from '$app/state';
	import config from '../../../newsletter.config';

	const error = $derived(page.url.searchParams.get('error'));
</script>

<svelte:head>
	<title>{error ? 'Something went wrong' : 'Check your email'} — {config.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 p-8 text-center">
	{#if error}
		<h1 class="text-2xl font-bold">Something went wrong</h1>
		<p class="text-gray-600">{error}</p>
		<a class="underline" style="color: {config.accentColor}" href={config.siteUrl}>Go back and try again</a>
	{:else}
		<h1 class="text-2xl font-bold">Almost there</h1>
		<p class="text-gray-600">
			We sent a confirmation email. Click the link inside it to finish subscribing to {config.name}.
		</p>
		<a class="underline" style="color: {config.accentColor}" href={config.siteUrl}>
			Back to {new URL(config.siteUrl).hostname}
		</a>
	{/if}
</main>
