<script lang="ts">
  import {
    Position,
    type NodeProps,
    Handle,
    useHandleConnections,
  } from "@xyflow/svelte";
  import Link from "lucide-svelte/icons/link";
  import Hash from "lucide-svelte/icons/hash";
  import AlignLeft from "lucide-svelte/icons/align-left";
  import Inbox from "lucide-svelte/icons/inbox";
  import { proofs } from "$lib/store";
  import { middleEllipsis, objectKind, openMenuFrom } from "../graphUtils";
  type $$Props = NodeProps;

  export let id: $$Props["id"];
  export let data: $$Props["data"];
  export let dragHandle: $$Props["dragHandle"] = undefined;
  dragHandle;
  export let type: $$Props["type"] = undefined;
  type;
  export let selected: $$Props["selected"] = undefined;
  export let isConnectable: $$Props["isConnectable"] = true;
  export let zIndex: $$Props["zIndex"] = 0;
  zIndex;
  export let width: $$Props["width"] = undefined;
  width;
  export let height: $$Props["height"] = undefined;
  height;
  export let dragging: $$Props["dragging"];
  dragging;
  export let targetPosition: $$Props["targetPosition"] = undefined;
  targetPosition;
  export let sourcePosition: $$Props["sourcePosition"] = undefined;
  sourcePosition;

  const connections = useHandleConnections({ nodeId: id, type: "target" });

  $: isConnectable =
    $connections.length === 0 || id.split("::")[0] === "plain-node";

  $: unassigned = id === "empty-node";
  $: label = String(data.label ?? "");
  $: kind = objectKind(label, unassigned);
  // A 64-hex object that is a loaded proof is a proof pointer target.
  $: isProof = kind === "hash" && $proofs.has(label);
  $: kindName = unassigned
    ? "No object"
    : isProof
      ? "Proof id"
      : kind === "url"
        ? "URL"
        : kind === "hash"
          ? "Hash"
          : "Text";

  let btn: HTMLButtonElement;
</script>

<div
  class="object-node relative inline-flex max-w-[180px] items-center rounded-full border bg-[hsl(var(--node-bg))] text-foreground shadow-card
    {unassigned
    ? 'border-dashed border-[hsl(var(--node-border))] text-muted-foreground'
    : 'border-[hsl(var(--node-border))]'}
    {selected ? 'ring-2 ring-[hsl(var(--ring))]' : ''}"
>
  <Handle type="target" position={Position.Left} {isConnectable} />
  <button
    bind:this={btn}
    type="button"
    class="flex min-w-0 items-center gap-1.5 rounded-full px-3 py-2 text-left text-xs"
    title={label}
    aria-label="Object, {kindName}: {label}. Press the context menu key for actions."
    aria-haspopup="menu"
    on:keydown={(e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        openMenuFrom(btn);
      }
    }}
  >
    {#if kind === "url"}<Link class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    {:else if kind === "hash"}<Hash class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    {:else if kind === "unassigned"}<Inbox class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    {:else}<AlignLeft class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{/if}
    <span class="min-w-0 truncate {kind === 'hash' ? 'font-mono' : ''}"
      >{kind === "hash" ? middleEllipsis(label, 16) : label}</span
    >
    {#if isProof}
      <span class="badge border-pointer/30 bg-pointer-bg text-pointer-text"
        >Proof</span
      >
    {/if}
  </button>
</div>
