<script lang="ts">
	import Editor from '$lib/components/Editor.svelte';
	import config from '../../../../../newsletter.config';
	import type { TiptapDoc } from '$lib/types';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// svelte-ignore state_referenced_locally -- the draft is loaded once; later edits live in `subject`
	let subject = $state(data.campaign.subject);
	let words = $state(0);
	let saveState = $state<'saved' | 'saving' | 'error' | 'idle'>('idle');
	let saveError = $state('');
	let pending: { subject?: string; body_json?: TiptapDoc } = {};
	let timer: ReturnType<typeof setTimeout> | null = null;
	const editable = $derived(data.campaign.status === 'draft');

	function queueSave(patch: { subject?: string; body_json?: TiptapDoc }) {
		if (!editable) return;
		pending = { ...pending, ...patch };
		saveState = 'saving';
		if (timer) clearTimeout(timer);
		timer = setTimeout(flush, 1500);
	}

	async function flush() {
		const payload = pending;
		pending = {};
		try {
			const res = await fetch(`/api/admin/campaigns/${data.campaign.id}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});
			const body = await res.json();
			if (!res.ok) throw new Error(body.message ?? 'Saving failed.');
			saveState = Object.keys(pending).length ? 'saving' : 'saved';
			saveError = '';
		} catch (error) {
			saveState = 'error';
			saveError = error instanceof Error ? error.message : 'Saving failed.';
		}
	}
</script>

<svelte:head>
	<title>Compose — {config.name}</title>
</svelte:head>

<main class="mx-auto max-w-3xl p-6" style="--accent: {config.accentColor}">
	<header class="mb-4 flex items-center justify-between gap-4">
		<a href="/admin" class="text-sm text-gray-500 hover:underline">← Dashboard</a>
		<div class="flex items-center gap-3 text-sm text-gray-500">
			<span>{words} words</span>
			{#if saveState === 'saving'}<span>Saving…</span>
			{:else if saveState === 'saved'}<span>Saved</span>
			{:else if saveState === 'error'}<span class="text-red-600" title={saveError}>Not saved!</span>{/if}
		</div>
	</header>

	{#if !editable}
		<p class="mb-4 rounded bg-amber-50 p-3 text-sm text-amber-800">
			This campaign has status “{data.campaign.status}” and can no longer be edited.
		</p>
	{/if}

	<input
		type="text"
		placeholder="Subject line"
		bind:value={subject}
		oninput={() => queueSave({ subject })}
		disabled={!editable}
		class="mb-4 w-full border-0 text-3xl font-bold focus:outline-none disabled:bg-transparent"
	/>

	{#if editable}
		<Editor
			initialContent={data.campaign.body_json}
			onDocChange={(doc) => queueSave({ body_json: doc })}
			onStats={(stats) => (words = stats.words)}
		/>
	{/if}
</main>
