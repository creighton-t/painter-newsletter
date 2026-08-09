<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { Editor } from '@tiptap/core';
	import StarterKit from '@tiptap/starter-kit';
	import Link from '@tiptap/extension-link';
	import Placeholder from '@tiptap/extension-placeholder';
	import GlobalDragHandle from 'tiptap-extension-global-drag-handle';
	import { PostImage } from '$lib/editor/extensions/post-image';
	import { ButtonBlock } from '$lib/editor/extensions/button-block';
	import { PullQuote } from '$lib/editor/extensions/pull-quote';
	import { EmbedBlock } from '$lib/editor/extensions/embed-block';
	import { BeforeAfter, FullBleed, Gallery, PhotoText } from '$lib/editor/extensions/image-forward';
	import { SlashMenu, type SlashItem } from '$lib/editor/extensions/slash-menu';
	import { uploadImage } from '$lib/editor/upload';
	import type { TiptapDoc } from '$lib/types';

	let {
		initialContent = null,
		extraSlashItems = [],
		onDocChange,
		onStats,
		onImageUploaded
	}: {
		initialContent?: TiptapDoc | null;
		extraSlashItems?: SlashItem[];
		onDocChange: (doc: TiptapDoc) => void;
		onStats?: (stats: { words: number }) => void;
		onImageUploaded?: (result: Awaited<ReturnType<typeof uploadImage>>) => void;
	} = $props();

	let element: HTMLDivElement;
	let fileInput: HTMLInputElement;
	let editor: Editor | null = null;
	let uploading = $state(0);
	let uploadError = $state('');

	export function getEditor(): Editor | null {
		return editor;
	}

	async function insertUpload(file: File) {
		uploading += 1;
		uploadError = '';
		try {
			const result = await uploadImage(file);
			editor
				?.chain()
				.focus()
				.insertPostImage({
					assetId: result.assetId,
					src: result.src,
					width: result.width,
					height: result.height,
					variants: result.variants
				})
				.run();
			onImageUploaded?.(result);
		} catch (error) {
			uploadError = error instanceof Error ? error.message : 'Upload failed.';
		} finally {
			uploading -= 1;
		}
	}

	async function insertEmbed() {
		const url = window.prompt('Paste a YouTube, Vimeo, or Instagram URL:');
		if (!url) return;
		try {
			const res = await fetch('/api/admin/unfurl', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ url })
			});
			const data = await res.json();
			if (!res.ok) throw new Error(data.message ?? 'Could not read that URL.');
			editor?.chain().focus().insertEmbedBlock(data).run();
		} catch (error) {
			uploadError = error instanceof Error ? error.message : 'Could not read that URL.';
		}
	}

	function setLink() {
		if (!editor) return;
		const existing = editor.getAttributes('link').href as string | undefined;
		const url = window.prompt('Link URL:', existing ?? 'https://');
		if (url === null) return;
		if (url === '') {
			editor.chain().focus().unsetLink().run();
			return;
		}
		editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
	}

	function imageFiles(items: DataTransfer | null): File[] {
		if (!items) return [];
		return Array.from(items.files).filter((file) => file.type.startsWith('image/'));
	}

	onMount(() => {
		editor = new Editor({
			element,
			extensions: [
				StarterKit.configure({
					heading: { levels: [2, 3] }
				}),
				Link.configure({ openOnClick: false, autolink: true }),
				Placeholder.configure({ placeholder: 'Write, or type “/” for blocks…' }),
				GlobalDragHandle.configure({ dragHandleWidth: 24 }),
				PostImage,
				ButtonBlock,
				PullQuote,
				EmbedBlock,
				Gallery,
				BeforeAfter,
				PhotoText,
				FullBleed,
				SlashMenu.configure({
					onPickImage: () => fileInput.click(),
					onEmbed: () => void insertEmbed(),
					extraItems: extraSlashItems
				})
			],
			content: initialContent && initialContent.type === 'doc' ? initialContent : '',
			editorProps: {
				attributes: { class: 'nl-editor focus:outline-none' },
				handleDrop: (_view, event) => {
					const files = imageFiles(event.dataTransfer);
					if (files.length === 0) return false;
					event.preventDefault();
					for (const file of files) void insertUpload(file);
					return true;
				},
				handlePaste: (_view, event) => {
					const files = imageFiles(event.clipboardData);
					if (files.length === 0) return false;
					event.preventDefault();
					for (const file of files) void insertUpload(file);
					return true;
				}
			},
			onUpdate: ({ editor: current }) => {
				onDocChange(current.getJSON() as TiptapDoc);
				const words = current.state.doc.textBetween(0, current.state.doc.content.size, ' ', ' ');
				onStats?.({ words: words.split(/\s+/).filter(Boolean).length });
			}
		});
	});

	onDestroy(() => {
		editor?.destroy();
		editor = null;
	});
</script>

<input
	bind:this={fileInput}
	type="file"
	accept="image/*"
	multiple
	class="hidden"
	onchange={(e) => {
		const files = Array.from((e.currentTarget as HTMLInputElement).files ?? []);
		for (const file of files) void insertUpload(file);
		(e.currentTarget as HTMLInputElement).value = '';
	}}
/>

<div class="mb-2 flex flex-wrap items-center gap-1 rounded border border-gray-200 bg-gray-50 p-1 text-sm">
	<button type="button" class="rounded px-2 py-1 font-bold hover:bg-gray-200" title="Bold"
		onclick={() => editor?.chain().focus().toggleBold().run()}>B</button>
	<button type="button" class="rounded px-2 py-1 italic hover:bg-gray-200" title="Italic"
		onclick={() => editor?.chain().focus().toggleItalic().run()}>I</button>
	<button type="button" class="rounded px-2 py-1 line-through hover:bg-gray-200" title="Strikethrough"
		onclick={() => editor?.chain().focus().toggleStrike().run()}>S</button>
	<button type="button" class="rounded px-2 py-1 font-mono hover:bg-gray-200" title="Inline code"
		onclick={() => editor?.chain().focus().toggleCode().run()}>{'<>'}</button>
	<button type="button" class="rounded px-2 py-1 underline hover:bg-gray-200" title="Link" onclick={setLink}>
		Link
	</button>
	<span class="mx-1 h-4 w-px bg-gray-300"></span>
	<button type="button" class="rounded px-2 py-1 hover:bg-gray-200"
		onclick={() => editor?.chain().focus().setNode('heading', { level: 2 }).run()}>H2</button>
	<button type="button" class="rounded px-2 py-1 hover:bg-gray-200"
		onclick={() => editor?.chain().focus().setNode('heading', { level: 3 }).run()}>H3</button>
	<button type="button" class="rounded px-2 py-1 hover:bg-gray-200" title="Insert image"
		onclick={() => fileInput.click()}>Image</button>
	{#if uploading > 0}
		<span class="ml-auto animate-pulse text-xs text-gray-500">Uploading…</span>
	{/if}
</div>

{#if uploadError}
	<p class="mb-2 rounded bg-red-50 p-2 text-sm text-red-700">{uploadError}</p>
{/if}

<div bind:this={element} class="min-h-[50vh]"></div>
