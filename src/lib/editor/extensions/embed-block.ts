import { Node, mergeAttributes } from '@tiptap/core';
import { makeRemoveButton } from './remove-button';

export interface EmbedBlockAttrs {
	url: string;
	provider: 'youtube' | 'vimeo' | 'instagram' | 'link';
	title: string;
	thumbnail: string;
}

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		embedBlock: {
			insertEmbedBlock: (attrs: EmbedBlockAttrs) => ReturnType;
		};
	}
}

/**
 * Embed by URL (YouTube, Vimeo, Instagram). Metadata is unfurled once at
 * insert time via /api/admin/unfurl and stored in attrs, so the email
 * renderer can build its card without network calls.
 */
export const EmbedBlock = Node.create({
	name: 'embedBlock',
	group: 'block',
	atom: true,
	draggable: true,

	addAttributes() {
		return {
			url: { default: '' },
			provider: { default: 'link' },
			title: { default: '' },
			thumbnail: { default: '' }
		};
	},

	parseHTML() {
		return [{ tag: 'div[data-embed-block]' }];
	},

	renderHTML({ HTMLAttributes }) {
		return ['div', mergeAttributes(HTMLAttributes, { 'data-embed-block': '' })];
	},

	addCommands() {
		return {
			insertEmbedBlock:
				(attrs) =>
				({ commands }) =>
					commands.insertContent({ type: this.name, attrs })
		};
	},

	addNodeView() {
		return ({ node, editor, getPos }) => {
			const dom = document.createElement('div');
			dom.className = 'nl-embed my-4 overflow-hidden rounded border border-gray-200';
			dom.dataset.embedBlock = '';
			const footer = document.createElement('div');
			footer.className = 'flex justify-end border-t border-gray-100 p-2';
			footer.append(makeRemoveButton(editor, getPos, () => node));

			const render = (n: typeof node) => {
				const a = n.attrs as EmbedBlockAttrs;
				dom.innerHTML = '';
				if (a.provider === 'youtube' || a.provider === 'vimeo') {
					const wrap = document.createElement('div');
					wrap.className = 'relative w-full';
					wrap.style.paddingTop = '56.25%';
					const iframe = document.createElement('iframe');
					iframe.className = 'absolute inset-0 h-full w-full';
					iframe.src = embedSrc(a);
					iframe.allowFullscreen = true;
					iframe.setAttribute('frameborder', '0');
					wrap.appendChild(iframe);
					dom.appendChild(wrap);
				} else {
					const card = document.createElement('a');
					card.href = a.url;
					card.target = '_blank';
					card.rel = 'noopener noreferrer';
					card.className = 'flex items-center gap-3 p-3 no-underline';
					if (a.thumbnail) {
						const img = document.createElement('img');
						img.src = a.thumbnail;
						img.className = 'h-16 w-16 rounded object-cover';
						img.alt = '';
						card.appendChild(img);
					}
					const text = document.createElement('div');
					const title = document.createElement('div');
					title.className = 'font-medium text-gray-900';
					title.textContent = a.title || a.url;
					const url = document.createElement('div');
					url.className = 'text-sm text-gray-500';
					url.textContent = a.url;
					text.append(title, url);
					card.appendChild(text);
					dom.appendChild(card);
				}
				dom.appendChild(footer);
			};
			render(node);

			return {
				dom,
				update: (updated) => {
					if (updated.type.name !== this.name) return false;
					node = updated;
					render(updated);
					return true;
				}
			};
		};
	}
});

export function embedSrc(attrs: Pick<EmbedBlockAttrs, 'url' | 'provider'>): string {
	try {
		const url = new URL(attrs.url);
		if (attrs.provider === 'youtube') {
			const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v');
			if (id) return `https://www.youtube-nocookie.com/embed/${id}`;
		}
		if (attrs.provider === 'vimeo') {
			const id = url.pathname.split('/').filter(Boolean)[0];
			if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
		}
	} catch {
		// fall through
	}
	return attrs.url;
}
