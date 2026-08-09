<script lang="ts">
	import config from '../../../newsletter.config';
</script>

<svelte:head>
	<title>Dashboard — {config.name}</title>
</svelte:head>

<main class="mx-auto max-w-3xl p-8">
	<h1 class="text-2xl font-bold">Dashboard</h1>
	<p class="mt-2 text-gray-600">Subscriber counts and recent sends will appear here.</p>
</main>
