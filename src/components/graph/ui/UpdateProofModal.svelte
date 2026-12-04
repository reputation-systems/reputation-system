<script lang="ts">
    import type { ReputationProof } from "$lib/ReputationProof";
    import OpinionModal from "./OpinionModal.svelte";

    // --- Component Props ---
    export let showModal: boolean;
    // The proof from which a box will be spent.
    export let proof: ReputationProof;
</script>

<OpinionModal bind:showModal {proof} title="New opinion" />
