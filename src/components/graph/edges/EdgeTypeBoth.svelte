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

  $: sourceData = data?.source;
  $: targetData = data?.target;

  $: [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  // Both directions share one line: it is solid only if both opinions are positive.
  $: allPositive = !!sourceData?.polarization && !!targetData?.polarization;
  $: style = allPositive
    ? "stroke: hsl(var(--edge-pos)); stroke-width: 2px;"
    : "stroke: hsl(var(--edge-neg)); stroke-width: 2px; stroke-dasharray: 6 4;";
</script>

<BaseEdge path={edgePath} {style} />
<EdgeLabelRenderer>
  <div
    style:transform="translate(-50%, -50%) translate({labelX}px,{labelY}px)"
    class="edge-label-wrap pointer-events-auto absolute flex items-center gap-1"
  >
    <EdgeBadge data={targetData} />
    <EdgeBadge data={sourceData} />
  </div>
</EdgeLabelRenderer>
