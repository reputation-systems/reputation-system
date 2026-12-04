<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import type { ReputationProof, RPBox } from "$lib/ReputationProof";
  import * as Dialog from "$lib/components/ui/dialog";
  import { Button } from "$lib/components/ui/button";
  import ChevronLeft from "lucide-svelte/icons/chevron-left";
  import ChevronRight from "lucide-svelte/icons/chevron-right";
  import ArrowRight from "lucide-svelte/icons/arrow-right";
  import List from "lucide-svelte/icons/list";
  import GalleryHorizontal from "lucide-svelte/icons/gallery-horizontal";
  import { EmptyState, DigestText } from "$lib/components/ui/descriptor";
  import ReputationCard from "../ReputationCard.svelte";

  export let objectId: string | null;
  export let proofs: Map<string, ReputationProof>;

  const dispatch = createEventDispatcher();

  // --- Component state ---
  let proofsAboutObject: { parentProof: ReputationProof; box: RPBox }[] = [];
  let activeView: "list" | "carousel" = "list";
  let carouselIndex = 0;

  $: if (objectId) {
    carouselIndex = 0;
  }

  $: if (objectId && proofs) {
    const allProofs = proofs;
    const relevantProofs: { parentProof: ReputationProof; box: RPBox }[] = [];
    allProofs.forEach((proof) => {
      proof.current_boxes.forEach((box) => {
        if (box.object_pointer === objectId) {
          relevantProofs.push({ parentProof: proof, box: box });
        }
      });
    });
    proofsAboutObject = relevantProofs;
  }

  $: positives = proofsAboutObject.filter((r) => r.box.polarization).length;
  $: negatives = proofsAboutObject.length - positives;
  $: objectAsProof = objectId ? proofs?.get(objectId) : undefined;
  $: visible =
    activeView === "list"
      ? proofsAboutObject
      : proofsAboutObject.slice(carouselIndex, carouselIndex + 1);
  $: isHex = !!objectId && /^[0-9a-fA-F]{64}$/.test(objectId);

  // --- Event handlers ---
  function handleClose() {
    dispatch("close");
  }

  function handleProofClick(proof: ReputationProof) {
    dispatch("viewProof", { proof: proof });
  }

  function nextItem() {
    if (proofsAboutObject.length > 0) {
      carouselIndex = (carouselIndex + 1) % proofsAboutObject.length;
    }
  }

  function prevItem() {
    if (proofsAboutObject.length > 0) {
      carouselIndex =
        (carouselIndex - 1 + proofsAboutObject.length) %
        proofsAboutObject.length;
    }
  }

  function onCarouselKey(e: KeyboardEvent) {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      nextItem();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      prevItem();
    }
  }
</script>

<Dialog.Root
  open={!!objectId}
  onOpenChange={(o) => {
    if (!o) handleClose();
  }}
>
  <Dialog.Content
    class="gap-4 sm:max-w-3xl [&>*]:min-w-0"
    aria-describedby={undefined}
  >
    {#if objectId}
      <header class="space-y-3 pr-8">
        <div class="flex flex-wrap items-center gap-2">
          <span class="section-title">Object</span>
          {#if objectAsProof}
            <span class="badge border-pointer/30 bg-pointer-bg text-pointer-text">This object is a proof</span>
          {/if}
        </div>
        {#if isHex}
          <Dialog.Title class="mono-digest text-xl leading-tight sm:text-2xl [overflow-wrap:anywhere]">
            {objectId.slice(0, 8)}…{objectId.slice(-6)}
          </Dialog.Title>
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span class="text-muted-foreground">Hash or id</span>
            <DigestText value={objectId} head={12} tail={8} />
          </div>
        {:else}
          <Dialog.Title class="line-clamp-4 text-xl leading-tight sm:text-2xl [overflow-wrap:anywhere]" title={objectId}>
            {objectId}
          </Dialog.Title>
        {/if}
        {#if objectAsProof}
          <Button
            variant="outline"
            size="sm"
            class="h-11 gap-1 sm:h-9"
            on:click={() => objectAsProof && handleProofClick(objectAsProof)}
          >
            Open this proof
            <ArrowRight class="h-4 w-4" aria-hidden="true" />
          </Button>
        {/if}
        <p class="help-text" aria-live="polite">
          {#if proofsAboutObject.length === 0}
            No opinions about this object.
          {:else}
            {proofsAboutObject.length}
            {proofsAboutObject.length === 1 ? "opinion" : "opinions"}:
            {positives} positive, {negatives} negative.
          {/if}
        </p>
      </header>

      {#if proofsAboutObject.length > 0}
        <div class="flex items-center justify-between gap-2">
          <h3 class="section-title">Opinions about this object</h3>
          <div class="flex gap-1" role="group" aria-label="Layout">
            <Button
              variant={activeView === "list" ? "secondary" : "ghost"}
              size="icon-sm"
              aria-label="List view"
              aria-pressed={activeView === "list"}
              title="List view"
              on:click={() => (activeView = "list")}
            >
              <List class="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              variant={activeView === "carousel" ? "secondary" : "ghost"}
              size="icon-sm"
              aria-label="One at a time"
              aria-pressed={activeView === "carousel"}
              title="One at a time"
              on:click={() => (activeView = "carousel")}
            >
              <GalleryHorizontal class="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {#if activeView === "carousel"}
          <!-- svelte-ignore a11y-no-static-element-interactions -->
          <div
            class="flex items-center justify-between gap-2"
            on:keydown={onCarouselKey}
          >
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Previous opinion"
              disabled={proofsAboutObject.length <= 1}
              on:click={prevItem}
            >
              <ChevronLeft class="h-4 w-4" aria-hidden="true" />
            </Button>
            <span class="text-sm tabular-nums text-muted-foreground" aria-live="polite">
              Opinion {carouselIndex + 1} of {proofsAboutObject.length}
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Next opinion"
              disabled={proofsAboutObject.length <= 1}
              on:click={nextItem}
            >
              <ChevronRight class="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        {/if}

        <ul class="space-y-3">
          {#each visible as ref (ref.box.box_id)}
            <li>
              <ReputationCard
                box={ref.box}
                variant="incoming"
                source={ref.parentProof}
                totalAmount={ref.parentProof.total_amount}
                {proofs}
                openable={true}
                on:open={() => handleProofClick(ref.parentProof)}
              />
            </li>
          {/each}
        </ul>
      {:else}
        <EmptyState
          title="No opinions about this object"
          description="No opinion of a type you know points at this object. Opinions of types you have not added in Types are hidden."
        />
      {/if}
    {/if}
  </Dialog.Content>
</Dialog.Root>
