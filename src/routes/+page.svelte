<script lang="ts">
	import config from '../../newsletter.config';
</script>

<svelte:head>
	<title>{config.name}</title>
</svelte:head>

<main class="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 p-8 text-center">
	<h1 class="text-3xl font-bold">{config.name}</h1>
	<p class="text-gray-600">
		This is the newsletter server for
		<a class="underline" style="color: {config.accentColor}" href={config.siteUrl}>{config.siteUrl}</a>.
	</p>
	{#if config.publicArchive}
		<a
			class="rounded px-4 py-2 font-medium text-white"
			style="background-color: {config.accentColor}"
			href="/archive"
		>
			Read past issues
		</a>
		<a class="text-sm text-gray-500 underline" href="/admin">Admin</a>
	{:else}
		<a
			class="rounded px-4 py-2 font-medium text-white"
			style="background-color: {config.accentColor}"
			href="/admin"
		>
			Go to admin
		</a>
	{/if}
</main>
