import { Node } from '@tiptap/core';

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		pullQuote: {
			setPullQuote: () => ReturnType;
		};
	}
}

/** Larger, accent-colored quote variant. Plain editable text content. */
export const PullQuote = Node.create({
	name: 'pullQuote',
	group: 'block',
	content: 'inline*',
	defining: true,

	parseHTML() {
		return [{ tag: 'blockquote[data-pull-quote]' }];
	},

	renderHTML() {
		return [
			'blockquote',
			{
				'data-pull-quote': '',
				class: 'nl-pullquote my-6 border-0 text-center text-2xl font-semibold leading-snug',
				style: 'color: var(--accent, #1a5fb4)'
			},
			0
		];
	},

	addCommands() {
		return {
			setPullQuote:
				() =>
				({ commands }) =>
					commands.setNode(this.name)
		};
	}
});
