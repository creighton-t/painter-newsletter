import { Node, mergeAttributes } from '@tiptap/core';
import { makeRemoveButton } from './remove-button';

export interface PostImageAttrs {
	assetId: string | null;
	src: string;
	width: number | null;
	height: number | null;
	alt: string;
	caption: string;
	href: string;
	/** normal | wide (full-bleed is its own node, added in phase 6) */
	size: 'normal' | 'wide';
	variants: Record<string, string> | null;
}

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		postImage: {
			insertPostImage: (attrs: Partial<PostImageAttrs> & { src: string }) => ReturnType;
		};
	}
}

/**
 * Single image block with caption, alt text, optional link, and size option.
 * Attrs (not nested content) hold caption/alt so the document JSON stays flat
 * and both renderers read one shape.
 */
export const PostImage = Node.create({
	name: 'postImage',
	group: 'block',
	atom: true,
	draggable: true,

	addAttributes() {
		return {
			assetId: { default: null },
			src: { default: '' },
			width: { default: null },
			height: { default: null },
			alt: { default: '' },
			caption: { default: '' },
			href: { default: '' },
			size: { default: 'normal' },
			variants: { default: null }
		};
	},

	parseHTML() {
		return [{ tag: 'figure[data-post-image]' }];
	},

	renderHTML({ HTMLAttributes }) {
		return ['figure', mergeAttributes(HTMLAttributes, { 'data-post-image': '' })];
	},

	addCommands() {
		return {
			insertPostImage:
				(attrs) =>
				({ commands }) =>
					commands.insertContent({ type: this.name, attrs })
		};
	},

	addNodeView() {
		return ({ node, editor, getPos }) => {
			const attrs = () => node.attrs as PostImageAttrs;
			const dom = document.createElement('figure');
			dom.className = 'nl-image my-4 rounded border border-gray-200 p-3';
			dom.dataset.postImage = '';

			const img = document.createElement('img');
			img.className = 'mx-auto max-h-[480px] rounded';
			const fields = document.createElement('div');
			fields.className = 'mt-2 flex flex-col gap-1';

			const caption = document.createElement('input');
			caption.placeholder = 'Caption (optional)';
			caption.className = 'w-full rounded border border-gray-200 px-2 py-1 text-sm';
			const alt = document.createElement('input');
			alt.placeholder = 'Alt text — describe the image';
			alt.className = 'w-full rounded border border-gray-200 px-2 py-1 text-sm';
			const href = document.createElement('input');
			href.placeholder = 'Link URL (optional)';
			href.className = 'w-full rounded border border-gray-200 px-2 py-1 text-sm';

			const row = document.createElement('div');
			row.className = 'flex items-center gap-2 text-sm';
			const sizeBtn = document.createElement('button');
			sizeBtn.type = 'button';
			sizeBtn.className = 'rounded border border-gray-300 px-2 py-0.5';
			const altWarning = document.createElement('span');
			altWarning.className = 'text-amber-600';
			const removeBtn = makeRemoveButton(editor, getPos, () => node);
			removeBtn.classList.add('ml-auto');
			row.append(sizeBtn, altWarning, removeBtn);
			fields.append(caption, alt, href, row);
			dom.append(img, fields);

			const update = (n: typeof node) => {
				const a = n.attrs as PostImageAttrs;
				img.src = a.src;
				img.alt = a.alt;
				if (caption.value !== a.caption) caption.value = a.caption;
				if (alt.value !== a.alt) alt.value = a.alt;
				if (href.value !== a.href) href.value = a.href;
				sizeBtn.textContent = a.size === 'wide' ? 'Width: wide' : 'Width: normal';
				altWarning.textContent = a.alt ? '' : 'Missing alt text';
			};
			update(node);

			const setAttr = (patch: Partial<PostImageAttrs>) => {
				const pos = typeof getPos === 'function' ? getPos() : null;
				if (pos == null) return;
				editor.view.dispatch(
					editor.view.state.tr.setNodeMarkup(pos, undefined, { ...attrs(), ...patch })
				);
			};

			caption.addEventListener('change', () => setAttr({ caption: caption.value }));
			alt.addEventListener('change', () => setAttr({ alt: alt.value }));
			href.addEventListener('change', () => setAttr({ href: href.value.trim() }));
			sizeBtn.addEventListener('click', () =>
				setAttr({ size: attrs().size === 'wide' ? 'normal' : 'wide' })
			);
			// Keep typing in the inputs from bubbling into ProseMirror.
			for (const input of [caption, alt, href]) {
				input.addEventListener('keydown', (e) => e.stopPropagation());
				input.addEventListener('paste', (e) => e.stopPropagation());
			}

			return {
				dom,
				update: (updated) => {
					if (updated.type.name !== this.name) return false;
					node = updated;
					update(updated);
					return true;
				},
				stopEvent: (event) => event.target !== img && dom.contains(event.target as globalThis.Node)
			};
		};
	}
});
