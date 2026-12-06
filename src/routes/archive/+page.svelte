<script lang="ts">
	import PostDate from '$lib/components/PostDate.svelte';
	import PublicShell from '$lib/components/PublicShell.svelte';
	import SignupForm from '$lib/components/SignupForm.svelte';
	import config from '../../../newsletter.config';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const description = `Every past issue of ${config.name}.`;
</script>

<svelte:head>
	<title>Archive — {config.name}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={data.url} />
	<meta property="og:title" content="{config.name} — Archive" />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={data.url} />
	<meta property="og:type" content="website" />
</svelte:head>

<PublicShell>
	<h1 class="text-3xl font-bold tracking-tight">Past issues</h1>

	<div class="mt-6">
		<SignupForm />
	</div>

	{#if data.posts.length === 0}
		<p class="mt-10 rounded-lg border border-dashed border-gray-300 p-8 text-center text-gray-500">
			No issues yet. Subscribe above and you’ll get the first one.
		</p>
	{:else}
		<ul class="mt-4 divide-y divide-gray-200">
			{#each data.posts as post (post.path)}
				<li>
					<a href={post.path} class="group flex items-start gap-4 py-6">
						<div class="min-w-0 flex-1">
							<p class="text-sm text-gray-500"><PostDate iso={post.date} /></p>
							<h2 class="mt-1 text-xl font-semibold group-hover:underline">{post.subject}</h2>
							{#if post.excerpt}
								<p class="mt-1.5 line-clamp-3 text-gray-600">{post.excerpt}</p>
							{/if}
						</div>
						{#if post.image}
							<img
								src={post.image}
								alt=""
								loading="lazy"
								class="h-20 w-20 shrink-0 rounded-md object-cover sm:h-24 sm:w-32"
							/>
						{/if}
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</PublicShell>
