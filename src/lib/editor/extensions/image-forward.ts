import { Node, mergeAttributes } from '@tiptap/core';
import { uploadImage, type UploadedImage } from '$lib/editor/upload';
import { makeRemoveButton } from './remove-button';

/** One image reference as stored in block attrs. */
export interface ImageRef {
	assetId: string | null;
	src: string;
	variants: Record<string, string> | null;
	width: number | null;
	height: number | null;
	alt: string;
}

export function toImageRef(result: UploadedImage): ImageRef {
	return {
		assetId: result.assetId,
		src: result.src,
		variants: result.variants,
		width: result.width,
		height: result.height,
		alt: ''
	};
}

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		imageForward: {
			insertGallery: () => ReturnType;
			insertBeforeAfter: () => ReturnType;
			insertPhotoText: () => ReturnType;
			insertFullBleed: () => ReturnType;
		};
	}
}

/* ------------------------------------------------------------------ */
/* Small DOM helpers shared by the node views                          */
/* ------------------------------------------------------------------ */

function el<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	className = '',
	text = ''
): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	if (className) node.className = className;
	if (text) node.textContent = text;
	return node;
}

function textInput(placeholder: string): HTMLInputElement {
	const input = el('input', 'w-full rounded border border-gray-200 px-2 py-1 text-sm');
	input.placeholder = placeholder;
	input.addEventListener('keydown', (e) => e.stopPropagation());
	input.addEventListener('paste', (e) => e.stopPropagation());
	return input;
}

function pickFiles(multiple: boolean, onFiles: (files: File[]) => void) {
	const input = document.createElement('input');
	input.type = 'file';
	input.accept = 'image/*';
	input.multiple = multiple;
	input.addEventListener('change', () => {
		onFiles(Array.from(input.files ?? []));
	});
	input.click();
}

type SetAttrs = (patch: Record<string, unknown>) => void;

function makeSetAttrs(editor: { view: { state: any; dispatch: (tr: any) => void } }, getPos: unknown, getAttrs: () => Record<string, unknown>): SetAttrs {
	return (patch) => {
		const pos = typeof getPos === 'function' ? (getPos as () => number | undefined)() : null;
		if (pos == null) return;
		editor.view.dispatch(editor.view.state.tr.setNodeMarkup(pos, undefined, { ...getAttrs(), ...patch }));
	};
}

/* ------------------------------------------------------------------ */
/* 9. Gallery: 2-6 images, shared optional caption                     */
/* ------------------------------------------------------------------ */

export const Gallery = Node.create({
	name: 'gallery',
	group: 'block',
	atom: true,
	draggable: true,

	addAttributes() {
		return { images: { default: [] as ImageRef[] }, caption: { default: '' } };
	},
	parseHTML: () => [{ tag: 'div[data-gallery]' }],
	renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-gallery': '' })],
	addCommands() {
		return {
			insertGallery:
				() =>
				({ commands }) =>
					commands.insertContent({ type: this.name })
		};
	},

	addNodeView() {
		return ({ node, editor, getPos }) => {
			const dom = el('div', 'nl-gallery my-4 rounded border border-gray-200 p-3');
			dom.dataset.gallery = '';
			const grid = el('div', 'grid grid-cols-2 gap-2 sm:grid-cols-3');
			const caption = textInput('Gallery caption (optional)');
			const controls = el('div', 'mt-2 flex items-center gap-2');
			const addBtn = el('button', 'rounded border border-gray-300 px-2 py-1 text-sm', 'Add images');
			addBtn.type = 'button';
			const status = el('span', 'text-sm text-gray-500');
			const removeBtn = makeRemoveButton(editor, getPos, () => node);
			removeBtn.classList.add('ml-auto');
			controls.append(addBtn, status, removeBtn);
			dom.append(grid, controls, el('div', 'mt-2'));
			dom.lastElementChild?.append(caption);

			const setAttrs = makeSetAttrs(editor, getPos, () => node.attrs);

			const render = (n: typeof node) => {
				const images = (n.attrs.images ?? []) as ImageRef[];
				grid.innerHTML = '';
				images.forEach((image, index) => {
					const cell = el('div', 'relative');
					const img = el('img', 'h-32 w-full rounded object-cover');
					img.src = image.src;
					img.alt = image.alt;
					const remove = el(
						'button',
						'absolute right-1 top-1 rounded bg-black/60 px-1.5 text-xs text-white',
						'✕'
					);
					remove.type = 'button';
					remove.addEventListener('click', () => {
						const next = images.filter((_, i) => i !== index);
						setAttrs({ images: next });
					});
					const altInput = textInput('Alt text');
					altInput.value = image.alt;
					altInput.className += ' mt-1';
					altInput.addEventListener('change', () => {
						const next = images.map((entry, i) => (i === index ? { ...entry, alt: altInput.value } : entry));
						setAttrs({ images: next });
					});
					cell.append(img, remove, altInput);
					grid.append(cell);
				});
				if (caption.value !== n.attrs.caption) caption.value = n.attrs.caption as string;
				status.textContent =
					images.length === 0
						? 'Add 2–6 images'
						: images.length > 6
							? 'Maximum is 6 images'
							: `${images.length} image${images.length === 1 ? '' : 's'}`;
			};
			render(node);

			addBtn.addEventListener('click', () =>
				pickFiles(true, async (files) => {
					const current = (node.attrs.images ?? []) as ImageRef[];
					const room = Math.max(0, 6 - current.length);
					status.textContent = 'Uploading…';
					const uploaded: ImageRef[] = [];
					for (const file of files.slice(0, room)) {
						try {
							uploaded.push(toImageRef(await uploadImage(file)));
						} catch (error) {
							status.textContent = error instanceof Error ? error.message : 'Upload failed.';
							return;
						}
					}
					setAttrs({ images: [...current, ...uploaded] });
				})
			);
			caption.addEventListener('change', () => setAttrs({ caption: caption.value }));

			return {
				dom,
				update: (updated) => {
					if (updated.type.name !== this.name) return false;
					node = updated;
					render(updated);
					return true;
				},
				stopEvent: (event) => dom.contains(event.target as globalThis.Node) && event.target !== dom
			};
		};
	}
});

/* ------------------------------------------------------------------ */
/* 10. Before/After pair                                               */
/* ------------------------------------------------------------------ */

export const BeforeAfter = Node.create({
	name: 'beforeAfter',
	group: 'block',
	atom: true,
	draggable: true,

	addAttributes() {
		return {
			before: { default: null as ImageRef | null },
			after: { default: null as ImageRef | null },
			beforeLabel: { default: 'Before' },
			afterLabel: { default: 'After' }
		};
	},
	parseHTML: () => [{ tag: 'div[data-before-after]' }],
	renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-before-after': '' })],
	addCommands() {
		return {
			insertBeforeAfter:
				() =>
				({ commands }) =>
					commands.insertContent({ type: this.name })
		};
	},

	addNodeView() {
		return ({ node, editor, getPos }) => {
			const dom = el('div', 'nl-before-after my-4 rounded border border-gray-200 p-3');
			dom.dataset.beforeAfter = '';
			const row = el('div', 'grid grid-cols-2 gap-3');
			const footer = el('div', 'mt-2 flex justify-end');
			footer.append(makeRemoveButton(editor, getPos, () => node));
			dom.append(row, footer);
			const setAttrs = makeSetAttrs(editor, getPos, () => node.attrs);

			const render = (n: typeof node) => {
				row.innerHTML = '';
				(['before', 'after'] as const).forEach((slot) => {
					const image = n.attrs[slot] as ImageRef | null;
					const cell = el('div', 'flex flex-col gap-1');
					const label = textInput('Label');
					label.value = String(n.attrs[`${slot}Label`] ?? '');
					label.addEventListener('change', () => setAttrs({ [`${slot}Label`]: label.value }));
					if (image) {
						const img = el('img', 'h-40 w-full rounded object-cover');
						img.src = image.src;
						img.alt = image.alt;
						cell.append(img);
						const altInput = textInput('Alt text');
						altInput.value = image.alt;
						altInput.addEventListener('change', () =>
							setAttrs({ [slot]: { ...image, alt: altInput.value } })
						);
						cell.append(altInput);
					} else {
						const btn = el(
							'button',
							'flex h-40 w-full items-center justify-center rounded border border-dashed border-gray-300 text-sm text-gray-500',
							`Upload “${slot}” photo`
						);
						btn.type = 'button';
						btn.addEventListener('click', () =>
							pickFiles(false, async ([file]) => {
								if (!file) return;
								btn.textContent = 'Uploading…';
								try {
									setAttrs({ [slot]: toImageRef(await uploadImage(file)) });
								} catch (error) {
									btn.textContent = error instanceof Error ? error.message : 'Upload failed.';
								}
							})
						);
						cell.append(btn);
					}
					cell.append(label);
					row.append(cell);
				});
			};
			render(node);

			return {
				dom,
				update: (updated) => {
					if (updated.type.name !== this.name) return false;
					node = updated;
					render(updated);
					return true;
				},
				stopEvent: (event) => dom.contains(event.target as globalThis.Node) && event.target !== dom
			};
		};
	}
});

/* ------------------------------------------------------------------ */
/* 11. Photo + text split (editable rich text alongside the image)     */
/* ------------------------------------------------------------------ */

export const PhotoText = Node.create({
	name: 'photoText',
	group: 'block',
	content: 'inline*',
	draggable: true,

	addAttributes() {
		return {
			image: { default: null as ImageRef | null },
			side: { default: 'left' as 'left' | 'right' }
		};
	},
	parseHTML: () => [{ tag: 'div[data-photo-text]' }],
	renderHTML: ({ HTMLAttributes }) => [
		'div',
		mergeAttributes(HTMLAttributes, { 'data-photo-text': '' }),
		0
	],
	addCommands() {
		return {
			insertPhotoText:
				() =>
				({ commands }) =>
					commands.insertContent({
						type: this.name,
						content: [{ type: 'text', text: 'Write alongside the photo…' }]
					})
		};
	},

	addNodeView() {
		return ({ node, editor, getPos }) => {
			const dom = el('div', 'nl-photo-text my-4 rounded border border-gray-200 p-3');
			dom.dataset.photoText = '';
			const wrap = el('div', 'flex gap-3');
			const media = el('div', 'w-2/5 shrink-0');
			const contentDOM = el('div', 'min-w-0 flex-1 text-[1.0625rem] leading-relaxed');
			const controls = el('div', 'mt-2 flex gap-2');
			const sideBtn = el('button', 'rounded border border-gray-300 px-2 py-0.5 text-sm');
			sideBtn.type = 'button';
			const removeBtn = makeRemoveButton(editor, getPos, () => node);
			removeBtn.classList.add('ml-auto');
			controls.append(sideBtn, removeBtn);
			wrap.append(media, contentDOM);
			dom.append(wrap, controls);

			const setAttrs = makeSetAttrs(editor, getPos, () => node.attrs);

			const render = (n: typeof node) => {
				const image = n.attrs.image as ImageRef | null;
				const side = n.attrs.side as string;
				media.innerHTML = '';
				wrap.style.flexDirection = side === 'right' ? 'row-reverse' : 'row';
				sideBtn.textContent = side === 'right' ? 'Photo: right' : 'Photo: left';
				if (image) {
					const img = el('img', 'w-full rounded object-cover');
					img.src = image.src;
					img.alt = image.alt;
					media.append(img);
					const altInput = textInput('Alt text');
					altInput.value = image.alt;
					altInput.className += ' mt-1';
					altInput.addEventListener('change', () => setAttrs({ image: { ...image, alt: altInput.value } }));
					media.append(altInput);
				} else {
					const btn = el(
						'button',
						'flex h-40 w-full items-center justify-center rounded border border-dashed border-gray-300 text-sm text-gray-500',
						'Upload photo'
					);
					btn.type = 'button';
					btn.addEventListener('click', () =>
						pickFiles(false, async ([file]) => {
							if (!file) return;
							btn.textContent = 'Uploading…';
							try {
								setAttrs({ image: toImageRef(await uploadImage(file)) });
							} catch (error) {
								btn.textContent = error instanceof Error ? error.message : 'Upload failed.';
							}
						})
					);
					media.append(btn);
				}
			};
			render(node);

			sideBtn.addEventListener('click', () =>
				setAttrs({ side: node.attrs.side === 'left' ? 'right' : 'left' })
			);

			return {
				dom,
				contentDOM,
				update: (updated) => {
					if (updated.type.name !== this.name) return false;
					node = updated;
					render(updated);
					return true;
				},
				stopEvent: (event) => {
					const target = event.target as HTMLElement;
					return dom.contains(target) && !contentDOM.contains(target) && target !== dom;
				}
			};
		};
	}
});

/* ------------------------------------------------------------------ */
/* 12. Full-bleed image: edge-to-edge, no caption chrome               */
/* ------------------------------------------------------------------ */

export const FullBleed = Node.create({
	name: 'fullBleedImage',
	group: 'block',
	atom: true,
	draggable: true,

	addAttributes() {
		return { image: { default: null as ImageRef | null } };
	},
	parseHTML: () => [{ tag: 'div[data-full-bleed]' }],
	renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-full-bleed': '' })],
	addCommands() {
		return {
			insertFullBleed:
				() =>
				({ commands }) =>
					commands.insertContent({ type: this.name })
		};
	},

	addNodeView() {
		return ({ node, editor, getPos }) => {
			const dom = el('div', 'nl-full-bleed my-4');
			dom.dataset.fullBleed = '';
			const setAttrs = makeSetAttrs(editor, getPos, () => node.attrs);
			const footer = el('div', 'mt-1 flex justify-end');
			footer.append(makeRemoveButton(editor, getPos, () => node));

			const render = (n: typeof node) => {
				const image = n.attrs.image as ImageRef | null;
				dom.innerHTML = '';
				if (image) {
					const img = el('img', 'w-full rounded');
					img.src = image.src;
					img.alt = image.alt;
					dom.append(img);
					const altInput = textInput('Alt text');
					altInput.value = image.alt;
					altInput.className += ' mt-1';
					altInput.addEventListener('change', () => setAttrs({ image: { ...image, alt: altInput.value } }));
					dom.append(altInput, footer);
				} else {
					const btn = el(
						'button',
						'flex h-48 w-full items-center justify-center rounded border border-dashed border-gray-300 text-sm text-gray-500',
						'Upload a full-bleed hero photo'
					);
					btn.type = 'button';
					btn.addEventListener('click', () =>
						pickFiles(false, async ([file]) => {
							if (!file) return;
							btn.textContent = 'Uploading…';
							try {
								setAttrs({ image: toImageRef(await uploadImage(file)) });
							} catch (error) {
								btn.textContent = error instanceof Error ? error.message : 'Upload failed.';
							}
						})
					);
					dom.append(btn, footer);
				}
			};
			render(node);

			return {
				dom,
				update: (updated) => {
					if (updated.type.name !== this.name) return false;
					node = updated;
					render(updated);
					return true;
				},
				stopEvent: (event) => dom.contains(event.target as globalThis.Node) && event.target !== dom
			};
		};
	}
});
