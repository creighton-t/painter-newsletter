<script lang="ts">
	import PostDate from '$lib/components/PostDate.svelte';
	import PublicShell from '$lib/components/PublicShell.svelte';
	import SignupForm from '$lib/components/SignupForm.svelte';
	import config from '../../../../newsletter.config';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>{data.subject} — {config.name}</title>
	{#if data.noindex}
		<meta name="robots" content="noindex" />
	{/if}
	{#if data.description}
		<meta name="description" content={data.description} />
		<meta property="og:description" content={data.description} />
	{/if}
	<link rel="canonical" href={data.url} />
	<meta property="og:title" content={data.subject} />
	<meta property="og:site_name" content={config.name} />
	<meta property="og:url" content={data.url} />
	<meta property="og:type" content="article" />
	{#if data.image}
		<meta property="og:image" content={data.image} />
		<meta name="twitter:card" content="summary_large_image" />
	{/if}
</svelte:head>

<PublicShell>
	{#if data.preview}
		<p class="mb-8 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
			Preview — this post hasn’t been sent, so only you can see this page while logged in.
		</p>
	{/if}

	<article>
		<header class="mb-8">
			<h1 class="text-3xl leading-tight font-bold tracking-tight sm:text-4xl">{data.subject}</h1>
			{#if !data.preview}
				<p class="mt-3 text-sm text-gray-500"><PostDate iso={data.date} /></p>
			{/if}
		</header>
		<!-- renderWeb escapes all user text and URLs -->
		<div class="nl-prose">{@html data.html}</div>
	</article>

	<div class="mt-14">
		<SignupForm />
	</div>

	<p class="mt-8 text-center text-sm">
		<a href="/archive" class="text-gray-500 underline hover:text-gray-900">← All past issues</a>
	</p>
</PublicShell>
