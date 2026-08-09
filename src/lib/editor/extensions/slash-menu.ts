import { Extension, type Editor, type Range } from '@tiptap/core';
import Suggestion from '@tiptap/suggestion';

export interface SlashMenuOptions {
	/** Open the file picker; the editor component handles upload + insert. */
	onPickImage: () => void;
	/** Ask for a URL and insert an embed card. */
	onEmbed: () => void;
	/** Extra items appended to the menu (phase 6 blocks register here). */
	extraItems: SlashItem[];
}

export interface SlashItem {
	title: string;
	hint: string;
	keywords: string;
	run: (editor: Editor, range: Range, options: SlashMenuOptions) => void;
}

const ITEMS: SlashItem[] = [
	{
		title: 'Heading 2',
		hint: 'Section heading',
		keywords: 'h2 heading title',
		run: (editor, range) => editor.chain().focus().deleteRange(range).setNode('heading', { level: 2 }).run()
	},
	{
		title: 'Heading 3',
		hint: 'Small heading',
		keywords: 'h3 heading subtitle',
		run: (editor, range) => editor.chain().focus().deleteRange(range).setNode('heading', { level: 3 }).run()
	},
	{
		title: 'Image',
		hint: 'Upload a photo',
		keywords: 'image photo picture upload',
		run: (editor, range, options) => {
			editor.chain().focus().deleteRange(range).run();
			options.onPickImage();
		}
	},
	{
		title: 'Quote',
		hint: 'Blockquote',
		keywords: 'quote blockquote',
		run: (editor, range) => editor.chain().focus().deleteRange(range).toggleBlockquote().run()
	},
	{
		title: 'Pull quote',
		hint: 'Big accent-colored quote',
		keywords: 'pull quote pullquote big',
		run: (editor, range) => editor.chain().focus().deleteRange(range).setPullQuote().run()
	},
	{
		title: 'Bullet list',
		hint: '• Unordered list',
		keywords: 'bullet list ul unordered',
		run: (editor, range) => editor.chain().focus().deleteRange(range).toggleBulletList().run()
	},
	{
		title: 'Numbered list',
		hint: '1. Ordered list',
		keywords: 'numbered list ol ordered',
		run: (editor, range) => editor.chain().focus().deleteRange(range).toggleOrderedList().run()
	},
	{
		title: 'Divider',
		hint: 'Horizontal rule',
		keywords: 'divider rule hr line separator',
		run: (editor, range) => editor.chain().focus().deleteRange(range).setHorizontalRule().run()
	},
	{
		title: 'Button',
		hint: 'Call-to-action link',
		keywords: 'button cta link book shop',
		run: (editor, range) => editor.chain().focus().deleteRange(range).insertButtonBlock().run()
	},
	{
		title: 'Gallery',
		hint: '2–6 photos in a grid',
		keywords: 'gallery grid photos images',
		run: (editor, range) => editor.chain().focus().deleteRange(range).insertGallery().run()
	},
	{
		title: 'Before / After',
		hint: 'Two photos, side by side',
		keywords: 'before after pair process restoration compare',
		run: (editor, range) => editor.chain().focus().deleteRange(range).insertBeforeAfter().run()
	},
	{
		title: 'Photo + text',
		hint: 'Image with text alongside',
		keywords: 'photo text split column side',
		run: (editor, range) => editor.chain().focus().deleteRange(range).insertPhotoText().run()
	},
	{
		title: 'Full-bleed image',
		hint: 'Edge-to-edge hero shot',
		keywords: 'full bleed hero wide edge',
		run: (editor, range) => editor.chain().focus().deleteRange(range).insertFullBleed().run()
	},
	{
		title: 'Embed',
		hint: 'YouTube, Vimeo, or Instagram URL',
		keywords: 'embed youtube vimeo instagram video',
		run: (editor, range, options) => {
			editor.chain().focus().deleteRange(range).run();
			options.onEmbed();
		}
	}
];

export const SlashMenu = Extension.create<SlashMenuOptions>({
	name: 'slashMenu',

	addOptions() {
		return {
			onPickImage: () => {},
			onEmbed: () => {},
			extraItems: []
		};
	},

	addProseMirrorPlugins() {
		const extension = this;
		let menu: HTMLDivElement | null = null;
		let selected = 0;
		let currentItems: SlashItem[] = [];
		let currentProps: { editor: Editor; range: Range } | null = null;

		const allItems = () => [...ITEMS, ...extension.options.extraItems];

		const renderMenu = () => {
			if (!menu) return;
			menu.innerHTML = '';
			currentItems.forEach((item, i) => {
				const row = document.createElement('button');
				row.type = 'button';
				row.className =
					'flex w-full flex-col items-start px-3 py-1.5 text-left ' +
					(i === selected ? 'bg-gray-100' : 'bg-white');
				row.innerHTML = `<span class="text-sm font-medium">${item.title}</span><span class="text-xs text-gray-500">${item.hint}</span>`;
				row.addEventListener('mousedown', (e) => {
					e.preventDefault();
					if (currentProps) item.run(currentProps.editor, currentProps.range, extension.options);
					destroy();
				});
				menu?.appendChild(row);
			});
			if (currentItems.length === 0) {
				const empty = document.createElement('div');
				empty.className = 'px-3 py-2 text-sm text-gray-400';
				empty.textContent = 'No matching blocks';
				menu.appendChild(empty);
			}
		};

		const destroy = () => {
			menu?.remove();
			menu = null;
		};

		return [
			Suggestion({
				editor: this.editor,
				char: '/',
				startOfLine: false,
				command: ({ editor, range, props }) => {
					(props as SlashItem).run(editor as Editor, range, extension.options);
				},
				items: ({ query }) => {
					const q = query.toLowerCase();
					return allItems().filter(
						(item) => item.title.toLowerCase().includes(q) || item.keywords.includes(q)
					);
				},
				render: () => ({
					onStart: (props) => {
						selected = 0;
						currentItems = props.items as SlashItem[];
						currentProps = { editor: props.editor as Editor, range: props.range };
						menu = document.createElement('div');
						menu.className =
							'z-50 max-h-72 w-64 overflow-y-auto rounded-md border border-gray-200 bg-white shadow-lg';
						menu.style.position = 'absolute';
						document.body.appendChild(menu);
						const rect = props.clientRect?.();
						if (rect) {
							menu.style.left = `${rect.left + window.scrollX}px`;
							menu.style.top = `${rect.bottom + window.scrollY + 4}px`;
						}
						renderMenu();
					},
					onUpdate: (props) => {
						currentItems = props.items as SlashItem[];
						currentProps = { editor: props.editor as Editor, range: props.range };
						selected = Math.min(selected, Math.max(0, currentItems.length - 1));
						const rect = props.clientRect?.();
						if (menu && rect) {
							menu.style.left = `${rect.left + window.scrollX}px`;
							menu.style.top = `${rect.bottom + window.scrollY + 4}px`;
						}
						renderMenu();
					},
					onKeyDown: (props) => {
						if (props.event.key === 'Escape') {
							destroy();
							return true;
						}
						if (props.event.key === 'ArrowDown') {
							selected = (selected + 1) % Math.max(currentItems.length, 1);
							renderMenu();
							return true;
						}
						if (props.event.key === 'ArrowUp') {
							selected = (selected - 1 + currentItems.length) % Math.max(currentItems.length, 1);
							renderMenu();
							return true;
						}
						if (props.event.key === 'Enter') {
							const item = currentItems[selected];
							if (item && currentProps) {
								item.run(currentProps.editor, currentProps.range, extension.options);
								destroy();
							}
							return true;
						}
						return false;
					},
					onExit: destroy
				})
			})
		];
	}
});
