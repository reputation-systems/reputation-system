<script lang="ts">
	import type { ReputationProof } from "$lib/ReputationProof";
	import {
		PageShell,
		PageHeader,
		EmptyState,
		TypeChip,
		DigestText,
	} from "$lib/components/ui/descriptor";
	import ReputationCard from "./ReputationCard.svelte";

	export let proofs: Map<string, ReputationProof>;
</script>

<PageShell width="wide">
	<PageHeader
		title="Proof explorer"
		subtitle="Every proof that was loaded, with the opinions it published."
	/>
	{#if proofs.size > 0}
		{#each [...proofs] as [tokenId, proof] (tokenId)}
			<section class="space-y-3" aria-label={`Proof ${tokenId}`}>
				<div class="space-y-2 border-b pb-2">
					<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
						<h2 class="section-title">Proof</h2>
						<DigestText value={tokenId} head={10} tail={8} />
					</div>
					<div class="flex flex-wrap gap-x-4 gap-y-1">
						{#each proof.types as type (type.id)}
							<TypeChip {type} compact />
						{/each}
					</div>
				</div>
				{#if proof.current_boxes.length > 0}
					<ul class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
						{#each proof.current_boxes as box (box.box_id)}
							<li class="min-w-0">
								<ReputationCard
									{box}
									totalAmount={proof.total_amount}
									{proofs}
								/>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="help-text">This proof has not published any opinion yet.</p>
				{/if}
			</section>
		{/each}
	{:else}
		<EmptyState
			title="No proofs loaded"
			description='Connect your wallet and turn on "Fetch All" to load the proofs of the network. Opinions of types you have not added in Types are hidden.'
		/>
	{/if}
</PageShell>
