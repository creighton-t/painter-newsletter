import { Node, mergeAttributes } from '@tiptap/core';
import { makeRemoveButton } from './remove-button';

export interface ButtonBlockAttrs {
	label: string;
	href: string;
}

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		buttonBlock: {
			insertButtonBlock: (attrs?: Partial<ButtonBlockAttrs>) => ReturnType;
		};
	}
}

/** Call-to-action button: label + URL, accent colored. */
export const ButtonBlock = Node.create({
	name: 'buttonBlock',
	group: 'block',
	atom: true,
	draggable: true,

	addAttributes() {
		return {
			label: { default: 'Book a project' },
			href: { default: '' }
		};
	},

	parseHTML() {
		return [{ tag: 'div[data-button-block]' }];
	},

	renderHTML({ HTMLAttributes }) {
		return ['div', mergeAttributes(HTMLAttributes, { 'data-button-block': '' })];
	},

	addCommands() {
		return {
			insertButtonBlock:
				(attrs = {}) =>
				({ commands }) =>
					commands.insertContent({ type: this.name, attrs })
		};
	},

	addNodeView() {
		return ({ node, editor, getPos }) => {
			const dom = document.createElement('div');
			dom.className = 'nl-button my-4 flex flex-col items-center gap-2 rounded border border-gray-200 p-3';
			dom.dataset.buttonBlock = '';

			const preview = document.createElement('span');
			preview.className = 'rounded px-4 py-2 font-semibold text-white';
			preview.style.backgroundColor = 'var(--accent, #1a5fb4)';

			const label = document.createElement('input');
			label.placeholder = 'Button label';
			label.className = 'w-full max-w-sm rounded border border-gray-200 px-2 py-1 text-sm';
			const href = document.createElement('input');
			href.placeholder = 'https://…';
			href.className = 'w-full max-w-sm rounded border border-gray-200 px-2 py-1 text-sm';
			dom.append(preview, label, href, makeRemoveButton(editor, getPos, () => node));

			const update = (n: typeof node) => {
				const a = n.attrs as ButtonBlockAttrs;
				preview.textContent = a.label || 'Button';
				if (label.value !== a.label) label.value = a.label;
				if (href.value !== a.href) href.value = a.href;
			};
			update(node);

			const setAttr = (patch: Partial<ButtonBlockAttrs>) => {
				const pos = typeof getPos === 'function' ? getPos() : null;
				if (pos == null) return;
				editor.view.dispatch(editor.view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...patch }));
			};
			label.addEventListener('change', () => setAttr({ label: label.value }));
			href.addEventListener('change', () => setAttr({ href: href.value.trim() }));
			for (const input of [label, href]) {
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
				stopEvent: (event) => dom.contains(event.target as globalThis.Node) && event.target !== dom
			};
		};
	}
});
