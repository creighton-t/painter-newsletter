import type { TiptapDoc } from '$lib/types';

const IMG = 'https://placehold.co/1600x1000/jpeg';
const VARIANTS = {
	'480': 'https://placehold.co/480x300/jpeg',
	'800': 'https://placehold.co/800x500/jpeg',
	'1600': 'https://placehold.co/1600x1000/jpeg'
};

/**
 * Fixture post exercising every block type. Rendering this through both
 * renderers is part of the test suite; it is also handy for eyeballing the
 * email in real clients. Phase 6 appends the image-forward blocks.
 */
export const fixturePost: TiptapDoc = {
	type: 'doc',
	content: [
		{
			type: 'paragraph',
			content: [
				{ type: 'text', text: 'Plain, ' },
				{ type: 'text', text: 'bold', marks: [{ type: 'bold' }] },
				{ type: 'text', text: ', ' },
				{ type: 'text', text: 'italic', marks: [{ type: 'italic' }] },
				{ type: 'text', text: ', ' },
				{ type: 'text', text: 'struck', marks: [{ type: 'strike' }] },
				{ type: 'text', text: ', ' },
				{ type: 'text', text: 'code', marks: [{ type: 'code' }] },
				{ type: 'text', text: ', and a ' },
				{ type: 'text', text: 'link', marks: [{ type: 'link', attrs: { href: 'https://example.com' } }] },
				{ type: 'text', text: '. Ampersands & <angles> get escaped.' }
			]
		},
		{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Heading two' }] },
		{ type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'Heading three' }] },
		{
			type: 'postImage',
			attrs: {
				assetId: null,
				src: IMG,
				variants: VARIANTS,
				width: 1600,
				height: 1000,
				alt: 'A hand-painted sign on brick',
				caption: 'Gold leaf on glass, day three.',
				href: 'https://example.com/portfolio',
				size: 'normal'
			}
		},
		{
			type: 'blockquote',
			content: [
				{ type: 'paragraph', content: [{ type: 'text', text: 'A regular quote about the trade.' }] }
			]
		},
		{ type: 'pullQuote', content: [{ type: 'text', text: 'Paint what the wall wants.' }] },
		{
			type: 'bulletList',
			content: [
				{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'One Shot lettering enamel' }] }] },
				{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Mack brushes' }] }] }
			]
		},
		{
			type: 'orderedList',
			content: [
				{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Pounce the pattern' }] }] },
				{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Letter the outline' }] }] }
			]
		},
		{ type: 'horizontalRule' },
		{ type: 'buttonBlock', attrs: { label: 'Book a project', href: 'https://example.com/contact' } },
		{
			type: 'embedBlock',
			attrs: {
				url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
				provider: 'youtube',
				title: 'Shop tour: brushes and mahl sticks',
				thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'
			}
		},
		{ type: 'paragraph', content: [{ type: 'text', text: 'That’s every standard block.' }] },
		{
			type: 'gallery',
			attrs: {
				images: [
					{ assetId: null, src: IMG, variants: VARIANTS, width: 1600, height: 1000, alt: 'Gallery one' },
					{ assetId: null, src: IMG, variants: VARIANTS, width: 1600, height: 1000, alt: 'Gallery two' },
					{ assetId: null, src: IMG, variants: VARIANTS, width: 1600, height: 1000, alt: 'Gallery three' }
				],
				caption: 'Three stages of the same window.'
			}
		},
		{
			type: 'beforeAfter',
			attrs: {
				before: { assetId: null, src: IMG, variants: VARIANTS, width: 1600, height: 1000, alt: 'Faded sign' },
				after: { assetId: null, src: IMG, variants: VARIANTS, width: 1600, height: 1000, alt: 'Restored sign' },
				beforeLabel: 'Before',
				afterLabel: 'After'
			}
		},
		{
			type: 'photoText',
			attrs: {
				image: { assetId: null, src: IMG, variants: VARIANTS, width: 1600, height: 1000, alt: 'Brush detail' },
				side: 'right'
			},
			content: [{ type: 'text', text: 'The photo sits beside this text in both renderers.' }]
		},
		{
			type: 'fullBleedImage',
			attrs: {
				image: { assetId: null, src: IMG, variants: VARIANTS, width: 1600, height: 1000, alt: 'Finished storefront, edge to edge' }
			}
		}
	]
};
