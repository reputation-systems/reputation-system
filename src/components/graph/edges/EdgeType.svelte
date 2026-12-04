<script lang="ts">
  import {
    type EdgeProps,
    getBezierPath,
    BaseEdge,
    EdgeLabelRenderer,
  } from "@xyflow/svelte";
  import EdgeBadge from "./EdgeBadge.svelte";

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

  // Positive is a solid line, negative a dashed one, so the polarity is not colour only.
  $: style = data?.polarization
    ? "stroke: hsl(var(--edge-pos)); stroke-width: 2px;"
    : "stroke: hsl(var(--edge-neg)); stroke-width: 2px; stroke-dasharray: 6 4;";
</script>

<BaseEdge path={edgePath} {style} />
<EdgeLabelRenderer>
  <div
    style:transform="translate(-50%, -50%) translate({labelX}px,{labelY}px)"
    class="edge-label-wrap pointer-events-auto absolute"
  >
    <EdgeBadge {data} />
  </div>
</EdgeLabelRenderer>
