<script lang="ts">
	import Editor from '$lib/components/Editor.svelte';
	import config from '../../../../../newsletter.config';
	import type { TiptapDoc } from '$lib/types';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// svelte-ignore state_referenced_locally -- the draft is loaded once; later edits live in local state
	let subject = $state(data.campaign.subject);
	// svelte-ignore state_referenced_locally
	let doc = $state<TiptapDoc>(data.campaign.body_json);
	let words = $state(0);
	let saveState = $state<'saved' | 'saving' | 'error' | 'idle'>('idle');
	let saveError = $state('');
	let mode = $state<'edit' | 'web' | 'email'>('edit');
	let preview = $state<{ web: string; email: string; emailBytes: number; gmailClipBytes: number } | null>(null);
	let previewError = $state('');
	let testSendState = $state('');
	let pending: { subject?: string; body_json?: TiptapDoc } = {};
	let timer: ReturnType<typeof setTimeout> | null = null;
	const editable = $derived(data.campaign.status === 'draft');

	const sizePercent = $derived(preview ? Math.round((preview.emailBytes / preview.gmailClipBytes) * 100) : 0);

	function queueSave(patch: { subject?: string; body_json?: TiptapDoc }) {
		if (!editable) return;
		pending = { ...pending, ...patch };
		saveState = 'saving';
		if (timer) clearTimeout(timer);
		timer = setTimeout(() => void flush(), 1500);
	}

	async function flush() {
		if (Object.keys(pending).length === 0) return;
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

	async function switchMode(next: 'edit' | 'web' | 'email') {
		mode = next;
		if (next === 'edit') return;
		previewError = '';
		try {
			await flush();
			const res = await fetch('/api/admin/preview', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ subject, body_json: doc })
			});
			const body = await res.json();
			if (!res.ok) throw new Error(body.message ?? 'Preview failed.');
			preview = body;
		} catch (error) {
			previewError = error instanceof Error ? error.message : 'Preview failed.';
		}
	}

	let sendState = $state('');

	async function sendCampaign() {
		const count = data.activeCount;
		if (count === 0) {
			sendState = 'There are no active subscribers yet.';
			return;
		}
		if (!subject.trim()) {
			sendState = 'Give the email a subject line first.';
			return;
		}
		if (!confirm(`Send “${subject}” to ${count} subscriber${count === 1 ? '' : 's'}? This can’t be undone.`)) {
			return;
		}
		sendState = 'Queueing…';
		try {
			await flush();
			const res = await fetch(`/api/admin/campaigns/${data.campaign.id}/send`, { method: 'POST' });
			const body = await res.json();
			sendState = body.message ?? (res.ok ? 'Queued.' : 'Sending failed.');
			if (res.ok) location.reload();
		} catch {
			sendState = 'Sending failed. Check your connection and try again.';
		}
	}

	async function testSend() {
		testSendState = 'Sending…';
		try {
			await flush();
			const res = await fetch(`/api/admin/campaigns/${data.campaign.id}/test-send`, { method: 'POST' });
			const body = await res.json();
			testSendState = body.message ?? (res.ok ? 'Sent.' : 'Failed.');
		} catch {
			testSendState = 'Test send failed.';
		}
	}
</script>

<svelte:head>
	<title>Compose — {config.name}</title>
</svelte:head>

<main class="mx-auto max-w-3xl p-6" style="--accent: {config.accentColor}">
	<header class="mb-4 flex flex-wrap items-center justify-between gap-3">
		<a href="/admin" class="text-sm text-gray-500 hover:underline">← Dashboard</a>
		<div class="flex items-center gap-1 rounded border border-gray-200 p-0.5 text-sm">
			{#each [['edit', 'Edit'], ['web', 'Web preview'], ['email', 'Email preview']] as [value, label] (value)}
				<button
					type="button"
					class="rounded px-3 py-1 {mode === value ? 'bg-gray-900 text-white' : 'hover:bg-gray-100'}"
					onclick={() => switchMode(value as 'edit' | 'web' | 'email')}
				>
					{label}
				</button>
			{/each}
		</div>
		<div class="flex items-center gap-3 text-sm text-gray-500">
			<span>{words} words</span>
			{#if saveState === 'saving'}<span>Saving…</span>
			{:else if saveState === 'saved'}<span>Saved</span>
			{:else if saveState === 'error'}<span class="text-red-600" title={saveError}>Not saved!</span>{/if}
			<button type="button" class="rounded border border-gray-300 px-3 py-1 hover:bg-gray-50" onclick={testSend}>
				Send test to me
			</button>
			{#if editable}
				<button
					type="button"
					class="rounded px-3 py-1 font-medium text-white"
					style="background-color: {config.accentColor}"
					onclick={sendCampaign}
				>
					Send
				</button>
			{/if}
		</div>
	</header>

	{#if testSendState}
		<p class="mb-3 rounded bg-blue-50 p-2 text-sm text-blue-800">{testSendState}</p>
	{/if}
	{#if sendState}
		<p class="mb-3 rounded bg-blue-50 p-2 text-sm text-blue-800">{sendState}</p>
	{/if}
	{#if !editable}
		<p class="mb-4 rounded bg-amber-50 p-3 text-sm text-amber-800">
			This campaign has status “{data.campaign.status}” and can no longer be edited.
		</p>
	{/if}
	{#if preview && sizePercent >= 85 && mode !== 'edit'}
		<p class="mb-3 rounded bg-amber-50 p-2 text-sm text-amber-800">
			This email is {Math.round(preview.emailBytes / 1024)}KB — {sizePercent}% of Gmail’s ~102KB clipping
			limit. Gmail will cut it off if it grows much more.
		</p>
	{/if}

	<div class:hidden={mode !== 'edit'}>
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
				onDocChange={(next) => {
					doc = next;
					queueSave({ body_json: next });
				}}
				onStats={(stats) => (words = stats.words)}
			/>
		{/if}
	</div>

	{#if mode === 'web'}
		{#if previewError}<p class="rounded bg-red-50 p-3 text-sm text-red-700">{previewError}</p>
		{:else if preview}
			<h1 class="mb-4 text-3xl font-bold">{subject || '(no subject)'}</h1>
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own sanitized renderer output -->
			<div class="nl-prose">{@html preview.web}</div>
		{:else}<p class="text-sm text-gray-500">Rendering…</p>{/if}
	{:else if mode === 'email'}
		{#if previewError}<p class="rounded bg-red-50 p-3 text-sm text-red-700">{previewError}</p>
		{:else if preview}
			<iframe
				title="Email preview"
				srcdoc={preview.email}
				class="h-[75vh] w-full rounded border border-gray-200 bg-white"
				sandbox=""
			></iframe>
		{:else}<p class="text-sm text-gray-500">Rendering…</p>{/if}
	{/if}
</main>
