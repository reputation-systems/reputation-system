<script lang="ts">
  import type { ReputationProof } from "$lib/ReputationProof";
  import OpinionModal from "../../ui/OpinionModal.svelte";

  // --- Component Props ---
  export let showModal: boolean;
  // The source proof from which the new pointer will be created.
  export let source_proof: ReputationProof;
  // The target object that the new pointer will reference.
  export let object_to_assign: string;
  // Callback function to manage the UI edge after the modal closes.
  export let delete_edge_function:
    | ((connection: any, txId: string | null) => void)
    | undefined = undefined;
  // The connection object from @xyflow/svelte.
  export let connection: any;

  /** Informs the parent about the transaction status when the modal closes. */
  function closed(txId: string | null) {
    if (delete_edge_function) {
      delete_edge_function(connection, txId);
    }
  }
</script>

<OpinionModal
  bind:showModal
  proof={source_proof}
  {object_to_assign}
  objectFixed
  title="New opinion from this proof"
  onClosed={closed}
/>
