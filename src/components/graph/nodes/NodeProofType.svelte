<script lang="ts">
  import {
    Position,
    type NodeProps,
    Handle,
    type Connection,
  } from "@xyflow/svelte";
  import Ellipsis from "lucide-svelte/icons/ellipsis";
  import type { ReputationProof } from "$lib/ReputationProof";
  import { building_graph, data_store } from "$lib/store";
  import { ClassBadge } from "$lib/components/ui/descriptor";
  import PointOneToAnother from "./point_to/PointOneToAnother.svelte";
  import { openMenuFrom } from "../graphUtils";
  import { get } from "svelte/store";

  // --- Component Props and SvelteFlow hooks ---
  type $$Props = NodeProps;
  export let id: $$Props["id"];
  export let data: $$Props["data"];
  export let selected: $$Props["selected"] = undefined;
  export let isConnectable: $$Props["isConnectable"] = true;
  export let targetPosition: $$Props["targetPosition"] = undefined;
  export let sourcePosition: $$Props["sourcePosition"] = undefined;
  id;
  isConnectable;
  targetPosition;
  sourcePosition;

  // --- Component State ---
  let showModal = false;
  // The proof data is passed in via the 'data' prop from the main graph component.
  let proof = data.proof as ReputationProof;
  // This will hold the information about the connection being made.
  let activeConnection: Connection | null = null;
  // This will be the ID of the object the new proof box will point to.
  let targetPointer: string | null = null;

  // --- Descriptor data to show ---
  $: first = proof.types?.[0];
  $: known = !!first && first.formal !== "";
  $: title = known ? first!.name : "Unknown type";
  $: extra = Math.max(0, (proof.types?.length ?? 0) - 1);
  $: kind = first?.isRepProof ? "proof-pointer" : "opinion";
  $: owned = proof.can_be_spend;
  $: shortProof = `${proof.token_id.slice(0, 8)}…${proof.token_id.slice(-4)}`;
  $: label = `Proof ${title}${extra ? ` and ${extra} more types` : ""}, id ${proof.token_id.slice(0, 8)}, ${owned ? "yours" : "external"}. Enter opens the details.`;

  let menuBtn: HTMLButtonElement;

  // --- Event Handlers ---

  /** Opens the data panel (double-click or Enter). */
  function handleDblClick() {
    data_store.set(proof);
  }

  function handleKey(e: KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      handleDblClick();
    }
  }

  /**
   * Triggered when a user completes a drag-connection from this node to a target handle.
   * It extracts the target information and opens a modal to create a new proof pointer.
   */
  function handleConnection(connections: Connection[]) {
    // A connection event can sometimes fire with an empty array, so we check.
    if (!connections || connections.length === 0) return;

    activeConnection = connections[0];

    // Do not allow creating new connections while the graph is being built.
    if (activeConnection && !get(building_graph)) {
      // The target node's ID is expected in the format "type::id" (e.g., "proof::abc..." or "object::xyz...").
      const [targetType, targetId] = activeConnection.target.split("::");

      if (targetId) {
        targetPointer = targetId;
        showModal = true;
      } else {
        console.warn(
          "Could not determine target ID from connection:",
          activeConnection,
        );
      }
    }
  }
</script>

<div
  class="proof-node relative w-[220px] rounded-lg border bg-[hsl(var(--node-bg))] text-foreground shadow-card
    {owned
    ? 'border-[hsl(var(--node-border))] border-l-4 border-l-primary'
    : 'border-[hsl(var(--node-border))]'}
    {selected ? 'ring-2 ring-[hsl(var(--ring))]' : ''}"
  title={owned ? "Yours: you can spend from this proof" : "External proof"}
>
  <Handle type="target" position={Position.Left} isConnectable />
  <Handle
    type="source"
    position={Position.Right}
    on:connect={handleConnection}
    isConnectable={proof.can_be_spend}
  />

  <button
    type="button"
    class="block w-full rounded-lg p-3 pr-9 text-left"
    aria-label={label}
    on:dblclick={handleDblClick}
    on:keydown={handleKey}
  >
    <span class="flex items-center gap-1.5">
      <span
        class="min-w-0 flex-1 truncate text-sm font-semibold {known
          ? ''
          : 'text-muted-foreground'}">{title}</span
      >
      {#if extra > 0}
        <span class="badge border-border bg-muted text-muted-foreground"
          >+{extra}</span
        >
      {/if}
    </span>
    <span class="mt-1 flex items-center gap-1.5">
      {#if known}<ClassBadge {kind} />{:else}
        <span
          class="badge border-dashed border-border text-muted-foreground"
          >Not in your types</span
        >
      {/if}
      {#if owned}
        <span class="badge border-primary/40 bg-primary/15 text-amber-text"
          >Yours</span
        >
      {/if}
    </span>
    <span class="mono-digest mt-1.5 block truncate text-muted-foreground"
      >{first ? first.id.slice(0, 8) : ""} · {shortProof}</span
    >
  </button>

  <button
    bind:this={menuBtn}
    type="button"
    class="nodrag nopan absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
    aria-label="Actions for this proof"
    aria-haspopup="menu"
    on:click|stopPropagation={() => openMenuFrom(menuBtn)}
  >
    <Ellipsis class="h-4 w-4" aria-hidden="true" />
  </button>
</div>

{#if showModal && activeConnection && targetPointer}
  <PointOneToAnother
    bind:showModal
    bind:connection={activeConnection}
    source_proof={proof}
    object_to_assign={targetPointer}
  />
{/if}
