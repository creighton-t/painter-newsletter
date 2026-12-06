<script lang="ts">
	import config from '../../../newsletter.config';

	let { heading = `Get ${config.name} by email` }: { heading?: string } = $props();
</script>

<!--
	Plain form post to /api/subscribe (which redirects to /subscribed), so it
	works without JavaScript. The hidden "website" field is the spam trap.
-->
<section class="rounded-lg border border-gray-200 bg-gray-50 p-6 text-center">
	<h2 class="text-lg font-semibold text-gray-900">{heading}</h2>
	<p class="mt-1 text-sm text-gray-600">New issues in your inbox. Unsubscribe any time.</p>
	<form action="/api/subscribe" method="POST" class="mx-auto mt-4 flex max-w-md flex-wrap gap-2">
		<label class="absolute -left-[9999px]" aria-hidden="true">
			Leave this empty
			<input type="text" name="website" tabindex="-1" autocomplete="off" />
		</label>
		<input
			type="email"
			name="email"
			required
			placeholder="you@example.com"
			aria-label="Email address"
			autocomplete="email"
			class="min-w-0 flex-1 basis-52 rounded-md border border-gray-300 bg-white px-3 py-2.5 text-base"
		/>
		<button
			type="submit"
			class="grow rounded-md px-5 py-2.5 text-base font-semibold text-white sm:grow-0"
			style="background-color: {config.accentColor}"
		>
			Subscribe
		</button>
	</form>
</section>
