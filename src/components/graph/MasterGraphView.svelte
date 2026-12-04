<script lang="ts">
  import { derived, get, writable } from "svelte/store";
  import {
    SvelteFlow,
    Background,
    type Node,
    Controls,
    MiniMap,
    Panel,
    Position,
    type Edge,
    ControlButton,
    type EdgeTypes,
    type NodeTypes,
  } from "@xyflow/svelte";

  import "@xyflow/svelte/dist/style.css";
  import { updateReputationProofList } from "$lib/fetch";
  import type { ReputationProof } from "$lib/ReputationProof";
  import dagre from "@dagrejs/dagre";

  import {
    advance_mode,
    building_graph,
    connected,
    fetch_all,
    proofs,
    types,
    searchStore,
    explorer_uri,
  } from "$lib/store";
  import { web_explorer_uri_tx } from "$lib/common/store";
  import { onMount } from "svelte";
  import { mode } from "mode-watcher";

  import Info from "lucide-svelte/icons/info";
  import ExternalLink from "lucide-svelte/icons/external-link";
  import Calculator from "lucide-svelte/icons/calculator";
  import Pencil from "lucide-svelte/icons/pencil";
  import Copy from "lucide-svelte/icons/copy";
  import ArrowDown from "lucide-svelte/icons/arrow-down";
  import ArrowRight from "lucide-svelte/icons/arrow-right";
  import ChevronDown from "lucide-svelte/icons/chevron-down";
  import Loader from "lucide-svelte/icons/loader-circle";
  import Share2 from "lucide-svelte/icons/share-2";
  import {
    EmptyState,
    Callout,
    TypeChip,
    PolarityBadge,
    LockBadge,
    DigestText,
  } from "$lib/components/ui/descriptor";
  import { navigateToTypes } from "$lib/components/ui/descriptor/nav";
  import { Button } from "$lib/components/ui/button/index.js";

  // UI Components
  import EdgeType from "./edges/EdgeType.svelte";
  import NodeCircleType from "./nodes/NodeCircleType.svelte";
  import ContextMenu from "./ui/ContextMenu.svelte";
  import UpdateProofModal from "./ui/UpdateProofModal.svelte";
  import ComputeSearchModal from "./ui/ComputeSearchModal.svelte";
  import NodeProofType from "./nodes/NodeProofType.svelte";
  import UnconfirmedEdgeType from "./edges/UnconfirmedEdgeType.svelte";
  import EdgeTypeBoth from "./edges/EdgeTypeBoth.svelte";
  import ObjectDetailModal from "../views/ObjectDetailModal.svelte";
  import ProofDetailModal from "../views/ProofDetailModal.svelte";
  import { middleEllipsis } from "./graphUtils";

  // --- Context menu state (one menu at a time) ---
  type MenuState =
    | { kind: "proof"; x: number; y: number; proof: ReputationProof }
    | { kind: "object"; x: number; y: number; id: string }
    | { kind: "edge"; x: number; y: number; datas: any[] };
  let menu: MenuState | null = null;

  // State of the modals
  let showObjectModal = false;
  let objectIdForModal: string | null = null;
  let showProofModal = false;
  let proofForModal: ReputationProof | null = null;
  let showUpdateModal = false;
  let updateProof: ReputationProof | null = null;
  let showComputeModal = false;
  let computeProof: ReputationProof | null = null;

  // Canvas height: from its top to the bottom of the viewport minus the footer.
  let container: HTMLDivElement;
  let canvasHeight = 560;
  function measure() {
    if (!container) return;
    const top = container.getBoundingClientRect().top + window.scrollY;
    canvasHeight = Math.max(360, window.innerHeight - top - 56);
  }
  onMount(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  });

  // --- Context Menu Handlers ---
  function handleNodeContextMenu({ detail: { event, node } }: any) {
    event.preventDefault();
    if (node.data.proof) {
      menu = {
        kind: "proof",
        x: event.clientX,
        y: event.clientY,
        proof: node.data.proof,
      };
    } else {
      menu = {
        kind: "object",
        x: event.clientX,
        y: event.clientY,
        id: node.data.label,
      };
    }
  }

  function handleEdgeContextMenu({ detail: { event, edge } }: any) {
    event.preventDefault();
    const datas = edge.data.box_id
      ? [edge.data]
      : [edge.data?.target, edge.data?.source].filter((d) => d?.box_id);
    if (datas.length > 0) {
      menu = { kind: "edge", x: event.clientX, y: event.clientY, datas };
    }
  }

  function closeMenu() {
    menu = null;
  }

  function copyText(text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
  }

  $: menuItems = buildMenuItems(menu);
  function buildMenuItems(m: MenuState | null) {
    if (!m) return [];
    if (m.kind === "proof") {
      const p = m.proof;
      const items = [
        {
          label: "Details",
          icon: Info,
          onSelect: () => onShowProofDetails({ detail: { proof: p } } as any),
        },
        {
          label: "Open in explorer",
          icon: ExternalLink,
          onSelect: () => {
            if (p.current_boxes.length === 0) return;
            window.open(
              `${get(web_explorer_uri_tx)}${p.current_boxes[0].box.transactionId}`,
              "_blank",
              "noopener",
            );
          },
        },
        {
          label: "Calculate",
          icon: Calculator,
          onSelect: () => {
            computeProof = p;
            showComputeModal = true;
          },
        },
      ];
      if (p.can_be_spend) {
        items.push({
          label: "Update",
          icon: Pencil,
          onSelect: () => {
            updateProof = p;
            showUpdateModal = true;
          },
        });
      }
      items.push({
        label: "Copy proof id",
        icon: Copy,
        onSelect: () => copyText(p.token_id),
      });
      return items;
    }
    if (m.kind === "object") {
      const id = m.id;
      return [
        {
          label: "Details",
          icon: Info,
          onSelect: () => onShowObjectDetails({ detail: { objectId: id } } as any),
        },
        { label: "Copy object", icon: Copy, onSelect: () => copyText(id) },
      ];
    }
    return m.datas.map((d) => ({
      label: m.datas.length > 1
        ? `Copy box id (${d.polarization ? "positive" : "negative"})`
        : "Copy box id",
      icon: Copy,
      onSelect: () => copyText(d.box_id),
    }));
  }

  // --- Modal Logic Handlers ---
  function onShowObjectDetails(event: CustomEvent) {
    objectIdForModal = event.detail.objectId;
    showObjectModal = true;
    // Make sure the other modal is closed
    showProofModal = false;
  }

  function onShowProofDetails(event: CustomEvent) {
    proofForModal = event.detail.proof;
    showProofModal = true;
    // Make sure the other modal is closed
    showObjectModal = false;
  }

  // --- Data Fetching Logic  ---
  let isFetching = false;
  let fetchError = "";
  async function fetchReputationProofs() {
    if (isFetching) return;
    isFetching = true;
    fetchError = "";
    try {
      if (!get(connected)) fetch_all.set(true);
      proofs.set(
        await updateReputationProofList(
          get(explorer_uri),
          get(connected),
          get(types),
          get(searchStore),
        ),
      );
      build_graph(Array.from(get(proofs).values()));
    } catch (error) {
      console.error("Failed to fetch proofs:", error);
      fetchError =
        "The explorer did not answer. Check your connection or the explorer link in Settings.";
    } finally {
      isFetching = false;
    }
  }

  const combinedStore = derived(
    [connected, searchStore, fetch_all, explorer_uri],
    ([$connected, $searchStore, $fetch_all, $explorer_uri]) => ({
      $connected,
      $searchStore,
      $fetch_all,
      $explorer_uri,
    }),
  );

  onMount(() => {
    fetchReputationProofs();
  });
  combinedStore.subscribe(() => {
    fetchReputationProofs();
  });

  // --- Graph Layout Logic  ---
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  // Sizes match the real cards: proof 220x88, object pill 180x40.
  function sizeOf(node: Node) {
    return node.type === "proof_type"
      ? { width: 220, height: 88 }
      : { width: 180, height: 40 };
  }

  function getLayoutedElements(
    nodesToLayout: Node[],
    edgesToLayout: Edge[],
    direction = "TB",
  ) {
    const isHorizontal = direction === "LR";
    dagreGraph.setGraph({ rankdir: direction, ranksep: 150, nodesep: 40 });

    nodesToLayout.forEach((node) => dagreGraph.setNode(node.id, sizeOf(node)));
    edgesToLayout.forEach((edge) =>
      dagreGraph.setEdge(edge.source, edge.target),
    );

    dagre.layout(dagreGraph);

    nodesToLayout.forEach((node) => {
      const nodeWithPosition = dagreGraph.node(node.id);
      node.targetPosition = isHorizontal ? Position.Left : Position.Top;
      node.sourcePosition = isHorizontal ? Position.Right : Position.Bottom;
      node.position = {
        x: nodeWithPosition.x - sizeOf(node).width / 2,
        y: nodeWithPosition.y - sizeOf(node).height / 2,
      };
    });

    return { nodes: nodesToLayout, edges: edgesToLayout };
  }

  function onLayout(direction: string) {
    const layouted = getLayoutedElements(get(nodes), get(edges), direction);
    nodes.set(layouted.nodes);
    edges.set(layouted.edges);
  }

  // --- Graph Builder  ---
  const nodes = writable<Node[]>([]);
  const edges = writable<Edge[]>([]);
  const nodeTypes: NodeTypes = {
    proof_type: NodeProofType,
    object_type: NodeCircleType,
  };
  const edgeTypes: EdgeTypes = {
    unconfirmed: UnconfirmedEdgeType,
    edge_type: EdgeType,
    edge_type_both: EdgeTypeBoth,
  };

  function build_graph(_proofs: ReputationProof[]) {
    if (get(building_graph)) {
      return;
    }
    building_graph.set(true);
    const newNodes: Map<string, Node> = new Map();
    const newEdges: Edge[] = [];
    const emptyEdges: Edge[] = [];

    _proofs.forEach((p) => {
      newNodes.set(`proof::${p.token_id}`, {
        id: `proof::${p.token_id}`,
        sourcePosition: Position.Bottom,
        targetPosition: Position.Top,
        data: { label: p.types.map((t) => t.name).join(", "), proof: p },
        type: "proof_type",
        position: { x: 0, y: 0 },
      });
    });

    _proofs.forEach((p) => {
      const sourceId = `proof::${p.token_id}`;

      p.current_boxes.forEach((b) => {
        const edgeData = {
          box_id: b.box_id,
          polarization: b.polarization,
          proportion: parseFloat(
            Number((b.token_amount / p.total_amount) * 100).toFixed(3),
          ),
          // Display data only (descriptor model): locked state and R9 mode.
          is_locked: b.is_locked,
          content_mode: b.content_mode,
          content_digest: b.content_digest,
          type: b.type,
          proof_id: p.token_id,
        };

        if (b.object_pointer) {
          let targetId: string;
          if (b.type.isRepProof) {
            targetId = `proof::${b.object_pointer}`;
          } else {
            targetId = `object::${b.object_pointer}`;
            if (!newNodes.has(targetId)) {
              newNodes.set(targetId, {
                id: targetId,
                data: { label: b.object_pointer },
                type: "object_type",
                sourcePosition: Position.Bottom,
                targetPosition: Position.Top,
                position: { x: 0, y: 0 },
              });
            }
          }
          newEdges.push({
            id: `box-edge::${b.box_id}`,
            source: sourceId,
            target: targetId,
            data: edgeData,
            type: "edge_type",
          });
        } else {
          emptyEdges.push({
            id: `box-edge::${b.box_id}`,
            source: sourceId,
            target: "empty-node",
            data: edgeData,
            type: "edge_type",
          });
        }
      });
    });

    if (emptyEdges.length > 0) {
      newNodes.set("empty-node", {
        id: "empty-node",
        data: { label: "Unassigned" },
        type: "object_type",
        position: { x: 0, y: 0 },
      });
      newEdges.push(...emptyEdges);
    }

    const finalEdges: Edge[] = [];
    const edgeMap = new Map<string, Edge>();
    newEdges.forEach((edge) => {
      const key = `${edge.source}-${edge.target}`;
      const reverseKey = `${edge.target}-${edge.source}`;

      if (edgeMap.has(reverseKey)) {
        const existingEdge = edgeMap.get(reverseKey)!;
        finalEdges.push({
          id: `both-${existingEdge.id}-${edge.id}`,
          source: existingEdge.source,
          target: existingEdge.target,
          data: { source: existingEdge.data, target: edge.data },
          type: "edge_type_both",
        });
        edgeMap.delete(reverseKey);
      } else {
        edgeMap.set(key, edge);
      }
    });
    edgeMap.forEach((edge) => finalEdges.push(edge));

    const layouted = getLayoutedElements(
      Array.from(newNodes.values()),
      finalEdges,
      window.innerWidth < window.innerHeight ? "TB" : "LR",
    );
    nodes.set(layouted.nodes);
    edges.set(layouted.edges);

    building_graph.set(false);
  }

  // --- Display numbers for the header panel ---
  $: proofList = Array.from($proofs.values());
  $: opinionCount = proofList.reduce((n, p) => n + p.current_boxes.length, 0);
  $: empty = !isFetching && !fetchError && $nodes.length === 0;
  $: loading = isFetching && $nodes.length === 0;
</script>

<div
  bind:this={container}
  class="relative w-full overflow-hidden border-y border-border"
  style="height:{canvasHeight}px"
>
  <SvelteFlow
    on:nodecontextmenu={handleNodeContextMenu}
    on:edgecontextmenu={handleEdgeContextMenu}
    on:paneclick={closeMenu}
    {nodes}
    {edges}
    {nodeTypes}
    {edgeTypes}
    colorMode={$mode === "dark" ? "dark" : "light"}
    fitView
  >
    <Background />
    <Controls showLock={$advance_mode} showZoom showFitView>
      {#if $advance_mode}
        <ControlButton
          on:click={() => onLayout("TB")}
          title="Vertical layout"
          aria-label="Vertical layout"><ArrowDown class="h-4 w-4" aria-hidden="true" /></ControlButton
        >
        <ControlButton
          on:click={() => onLayout("LR")}
          title="Horizontal layout"
          aria-label="Horizontal layout"><ArrowRight class="h-4 w-4" aria-hidden="true" /></ControlButton
        >
      {/if}
    </Controls>
    {#if $advance_mode}
      <MiniMap />
    {/if}

    <Panel position="top-left">
      <div class="w-[min(18rem,calc(100vw-2rem))] rounded-xl border border-border bg-card/95 text-card-foreground shadow-card backdrop-blur">
        <details class="group">
          <summary
            class="flex min-h-[44px] cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm [&::-webkit-details-marker]:hidden"
          >
            <Share2 class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span class="flex-1 font-medium"
              >{proofList.length} {proofList.length === 1 ? "proof" : "proofs"}, {opinionCount}
              {opinionCount === 1 ? "opinion" : "opinions"}</span
            >
            <ChevronDown class="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
            <span class="sr-only">Legend and filter</span>
          </summary>
          <div class="space-y-3 border-t border-border px-3 py-3 text-xs">
            <p class="help-text">
              Showing {$fetch_all ? "all proofs" : "your proofs"} whose type you know ({$types.size} known).
            </p>
            <ul class="space-y-2">
              <li class="flex items-center gap-2">
                <span class="inline-block h-4 w-6 shrink-0 rounded-sm border border-[hsl(var(--node-border))] border-l-4 border-l-primary bg-[hsl(var(--node-bg))]"></span>
                Your proof (you can spend from it)
              </li>
              <li class="flex items-center gap-2">
                <span class="inline-block h-4 w-6 shrink-0 rounded-sm border border-[hsl(var(--node-border))] bg-[hsl(var(--node-bg))]"></span>
                Other proof
              </li>
              <li class="flex items-center gap-2">
                <span class="inline-block h-3 w-6 shrink-0 rounded-full border border-[hsl(var(--node-border))] bg-[hsl(var(--node-bg))]"></span>
                Object: URL, hash, text, or a proof id
              </li>
              <li class="flex items-center gap-2">
                <svg class="h-3 w-6 shrink-0" viewBox="0 0 24 6" aria-hidden="true"><line x1="0" y1="3" x2="24" y2="3" stroke="hsl(var(--edge-pos))" stroke-width="2" /></svg>
                <PolarityBadge positive showText={false} /> Positive opinion
              </li>
              <li class="flex items-center gap-2">
                <svg class="h-3 w-6 shrink-0" viewBox="0 0 24 6" aria-hidden="true"><line x1="0" y1="3" x2="24" y2="3" stroke="hsl(var(--edge-neg))" stroke-width="2" stroke-dasharray="5 3" /></svg>
                <PolarityBadge positive={false} showText={false} /> Negative opinion (dashed)
              </li>
              <li class="flex items-center gap-2">
                <LockBadge locked showText={false} /> Locked: the owner cannot unlock it
              </li>
              <li class="flex items-center gap-2">
                <span class="badge border-pointer/30 bg-pointer-bg text-pointer-text">Proof</span>
                Points to another proof
              </li>
            </ul>
            <p class="help-text">
              The percentage is the share of the proof's supply. Right-click a node, or use its
              actions button, for the menu. Double-click or press Enter for details.
            </p>
          </div>
        </details>
      </div>
    </Panel>
  </SvelteFlow>

  {#if loading || fetchError || empty}
    <div class="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4">
      <div class="pointer-events-auto w-full max-w-md rounded-xl bg-card shadow-card">
        {#if loading}
          <div class="flex items-center gap-3 rounded-xl border border-border p-5" role="status" aria-busy="true">
            <Loader class="h-5 w-5 shrink-0 animate-spin text-amber-text" aria-hidden="true" />
            <span class="text-sm">Reading opinions from the explorer…</span>
          </div>
        {:else if fetchError}
          <Callout tone="danger" title="Could not load the graph">
            <p class="text-sm">{fetchError}</p>
            <Button type="button" variant="outline" size="sm" class="mt-3" on:click={fetchReputationProofs}
              >Retry</Button
            >
          </Callout>
        {:else}
          <EmptyState
            title="No opinions to draw"
            description="Only opinions whose formal you know are shown. Add the types you trust and they will appear here."
          >
            <Share2 slot="icon" class="h-5 w-5" aria-hidden="true" />
            <svelte:fragment slot="actions">
              <Button type="button" on:click={() => navigateToTypes("types")}>Add types</Button>
              {#if !$fetch_all}
                <Button type="button" variant="outline" on:click={() => fetch_all.set(true)}
                  >Show all proofs</Button
                >
              {/if}
            </svelte:fragment>
          </EmptyState>
        {/if}
      </div>
    </div>
  {/if}

  {#if menu}
    <ContextMenu
      x={menu.x}
      y={menu.y}
      title={menu.kind === "proof" ? "Proof" : menu.kind === "object" ? "Object" : "Opinion"}
      items={menuItems}
      on:close={closeMenu}
    >
      {#if menu.kind === "proof"}
        {#each menu.proof.types as t (t.id)}
          <TypeChip type={t.formal === "" ? null : t} digest={t.id} compact href={undefined} />
        {/each}
        <div class="mt-1"><DigestText value={menu.proof.token_id} label="Proof id" head={8} tail={6} /></div>
        <p class="help-text mt-1">{menu.proof.can_be_spend ? "Yours" : "External"}</p>
      {:else if menu.kind === "object"}
        <span class="block break-all text-sm" title={menu.id}>{middleEllipsis(menu.id, 40)}</span>
      {:else}
        {#each menu.datas as d (d.box_id)}
          <div class="mb-1 flex flex-wrap items-center gap-1.5">
            <PolarityBadge positive={!!d.polarization} />
            <LockBadge locked={!!d.is_locked} />
            <span class="text-xs tabular-nums">{d.proportion}%</span>
          </div>
          {#if d.type}<TypeChip type={d.type.formal === "" ? null : d.type} digest={d.type.id} compact href={undefined} />{/if}
          <div><DigestText value={d.box_id} label="Box id" head={8} tail={6} /></div>
          <p class="help-text">
            {d.content_mode === "id" ? "Content is a digest" : "Content is inline"}
          </p>
        {/each}
      {/if}
    </ContextMenu>
  {/if}

  {#if showObjectModal}
    <ObjectDetailModal
      objectId={objectIdForModal}
      proofs={$proofs}
      on:close={() => (showObjectModal = false)}
      on:viewProof={onShowProofDetails}
    />
  {/if}

  {#if showProofModal && proofForModal}
    <ProofDetailModal
      proof={proofForModal}
      proofs={$proofs}
      bind:showModal={showProofModal}
      on:close={() => (showProofModal = false)}
      on:viewObject={onShowObjectDetails}
    />
  {/if}

  {#if showUpdateModal && updateProof}
    <UpdateProofModal bind:showModal={showUpdateModal} proof={updateProof} />
  {/if}
  {#if showComputeModal && computeProof}
    <ComputeSearchModal bind:showModal={showComputeModal} proof={computeProof} />
  {/if}
</div>
