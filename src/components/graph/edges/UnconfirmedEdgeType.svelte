<script lang="ts">
  import {
    type EdgeProps,
    getBezierPath,
    BaseEdge,
    EdgeLabelRenderer,
  } from "@xyflow/svelte";
  import Clock from "lucide-svelte/icons/clock";
  import { web_explorer_uri_tx } from "$lib/common/store";

  type $$Props = EdgeProps;

  export let sourceX: $$Props["sourceX"];
  export let sourceY: $$Props["sourceY"];
  export let sourcePosition: $$Props["sourcePosition"];
  export let targetX: $$Props["targetX"];
  export let targetY: $$Props["targetY"];
  export let targetPosition: $$Props["targetPosition"];
  export let data: $$Props["data"] = undefined;

  $: [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });
</script>

<BaseEdge
  path={edgePath}
  style="stroke: hsl(var(--muted-foreground)); stroke-width: 2px; stroke-dasharray: 2 5;"
/>
<EdgeLabelRenderer>
  <div
    style:transform="translate(-50%, -50%) translate({labelX}px,{labelY}px)"
    class="pointer-events-auto absolute inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-dashed border-border bg-card px-1.5 py-1 text-[0.6875rem] font-semibold text-muted-foreground shadow-card"
  >
    <Clock class="h-3 w-3" aria-hidden="true" />
    <span>Pending in mempool</span>
    {#if data?.tx_id}
      <a
        class="underline underline-offset-2 text-amber-text"
        target="_blank"
        rel="noopener noreferrer"
        href="{$web_explorer_uri_tx}{data.tx_id}"
        >{data.tx_id.slice(0, 8)}</a
      >
    {/if}
  </div>
</EdgeLabelRenderer>
