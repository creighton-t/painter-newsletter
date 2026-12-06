<script lang="ts">
	import { onMount } from 'svelte';

	let { iso }: { iso: string } = $props();

	const format = (timeZone?: string) =>
		new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone });

	// Server renders in UTC; the browser then switches to the reader's own
	// time zone, so an evening send doesn't show tomorrow's date.
	let local = $state(false);
	onMount(() => {
		local = true;
	});
	const label = $derived(format(local ? undefined : 'UTC'));
</script>

<time datetime={iso}>{label}</time>
