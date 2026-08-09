/**
 * Shared "✕ Remove" button for custom block node views.
 *
 * Custom blocks are atoms with input fields that swallow clicks, so the
 * only built-in way to delete one is selecting the node and pressing
 * Backspace — invisible to non-technical users. Every block node view
 * appends one of these instead.
 */
export function makeRemoveButton(
	editor: { view: { state: any; dispatch: (tr: any) => void; focus: () => void } },
	getPos: unknown,
	getNode: () => { nodeSize: number }
): HTMLButtonElement {
	const btn = document.createElement('button');
	btn.type = 'button';
	btn.title = 'Remove this block';
	btn.textContent = '✕ Remove';
	btn.className =
		'rounded border border-gray-300 px-2 py-0.5 text-sm text-gray-500 hover:border-red-300 hover:bg-red-50 hover:text-red-600';
	btn.addEventListener('click', (e) => {
		e.preventDefault();
		const pos = typeof getPos === 'function' ? (getPos as () => number | undefined)() : null;
		if (pos == null) return;
		editor.view.dispatch(editor.view.state.tr.delete(pos, pos + getNode().nodeSize));
		editor.view.focus();
	});
	return btn;
}
