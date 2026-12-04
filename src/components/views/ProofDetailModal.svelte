<script lang="ts">
    import type { ReputationProof, RPBox } from "$lib/ReputationProof";
    import { createEventDispatcher } from "svelte";
    import * as Dialog from "$lib/components/ui/dialog";
    import { Button } from "$lib/components/ui/button";
    import ArrowLeft from "lucide-svelte/icons/arrow-left";
    import ChevronLeft from "lucide-svelte/icons/chevron-left";
    import ChevronRight from "lucide-svelte/icons/chevron-right";
    import List from "lucide-svelte/icons/list";
    import GalleryHorizontal from "lucide-svelte/icons/gallery-horizontal";
    import {
        TypeChip,
        DigestText,
        EmptyState,
        SegmentedTabs,
    } from "$lib/components/ui/descriptor";
    import ReputationCard from "../ReputationCard.svelte";

    export let proof: ReputationProof;
    export let showModal: boolean;
    export let proofs: Map<string, ReputationProof>;

    const dispatch = createEventDispatcher();

    // --- Component State ---
    let activeTab: "boxes" | "pointedBy" = "boxes";
    let activeView: "list" | "carousel" = "list";
    let carouselIndex = 0;
    let activeProof: ReputationProof;
    let history: ReputationProof[] = [];

    // --- Reactivity ---
    $: if (proof) {
        activeProof = proof;
        history = [];
        activeTab = proof.current_boxes.length > 0 ? "boxes" : "pointedBy";
        activeView = "list"; // Reset view on new proof
        carouselIndex = 0;
    }

    let referringBoxes: { parentProof: ReputationProof; box: RPBox }[] = [];
    $: {
        if (activeProof && proofs) {
            const currentProofId = activeProof.token_id;
            const foundBoxes: { parentProof: ReputationProof; box: RPBox }[] =
                [];

            for (const otherProof of proofs.values()) {
                if (otherProof.token_id === currentProofId) continue;
                for (const box of otherProof.current_boxes) {
                    if (box.object_pointer === currentProofId) {
                        foundBoxes.push({ parentProof: otherProof, box: box });
                    }
                }
            }
            referringBoxes = foundBoxes;
        }
    }

    type Item = { box: RPBox; source: ReputationProof | null };
    $: items = (
        activeTab === "boxes"
            ? (activeProof?.current_boxes ?? []).map((box) => ({
                  box,
                  source: null,
              }))
            : referringBoxes.map((r) => ({ box: r.box, source: r.parentProof }))
    ) as Item[];
    $: visible =
        activeView === "list"
            ? items
            : items.slice(carouselIndex, carouselIndex + 1);

    // --- Event Handlers ---
    function closeModal() {
        dispatch("close");
    }

    function viewProofDetails(targetProofId: string) {
        if (!targetProofId) return;
        const newProof = proofs.get(targetProofId);

        if (newProof) {
            history = [...history, activeProof];
            activeProof = newProof;
            activeTab = newProof.current_boxes.length > 0 ? "boxes" : "pointedBy";
            carouselIndex = 0;
        }
    }

    function goBack() {
        const prev = history[history.length - 1];
        if (!prev) return;
        history = history.slice(0, -1);
        activeProof = prev;
        activeTab = prev.current_boxes.length > 0 ? "boxes" : "pointedBy";
        carouselIndex = 0;
    }

    function handleOpinionClick(box: RPBox) {
        if (!box.object_pointer) return;
        const isProofPointer = box.type.isRepProof;

        if (isProofPointer && proofs.has(box.object_pointer)) {
            viewProofDetails(box.object_pointer);
        } else if (!isProofPointer) {
            dispatch("viewObject", { objectId: box.object_pointer });
        }
    }

    function openItem(it: Item) {
        if (it.source) viewProofDetails(it.source.token_id);
        else handleOpinionClick(it.box);
    }

    function isOpenable(it: Item): boolean {
        if (it.source) return true;
        return !it.box.type.isRepProof || proofs.has(it.box.object_pointer);
    }

    // --- Carousel Functions ---
    function nextItem() {
        if (items.length > 0) carouselIndex = (carouselIndex + 1) % items.length;
    }

    function prevItem() {
        if (items.length > 0)
            carouselIndex = (carouselIndex - 1 + items.length) % items.length;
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

    function setTab(id: string) {
        activeTab = id as "boxes" | "pointedBy";
        carouselIndex = 0;
    }

    $: shortId = activeProof
        ? `${activeProof.token_id.slice(0, 8)}…${activeProof.token_id.slice(-6)}`
        : "";
</script>

<Dialog.Root
    open={showModal && !!activeProof}
    onOpenChange={(o) => {
        if (!o) closeModal();
    }}
>
    <Dialog.Content
        class="gap-4 sm:max-w-3xl [&>*]:min-w-0"
        aria-describedby={undefined}
    >
        {#if activeProof}
            <header class="space-y-3 pr-8">
                {#if history.length > 0}
                    <Button
                        variant="ghost"
                        size="sm"
                        class="-ml-2 h-11 gap-1 sm:h-9"
                        on:click={goBack}
                    >
                        <ArrowLeft class="h-4 w-4" aria-hidden="true" />
                        Back to {history[history.length - 1].token_id.slice(0, 8)}…
                    </Button>
                {/if}
                <div class="flex flex-wrap items-center gap-2">
                    <span class="section-title">Proof</span>
                    <span
                        class="badge border-border bg-muted text-muted-foreground"
                        title="Network">{activeProof.network}</span
                    >
                </div>
                <Dialog.Title class="mono-digest text-xl leading-tight sm:text-2xl [overflow-wrap:anywhere]">
                    {shortId}
                </Dialog.Title>
                <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <span class="text-muted-foreground">Proof id</span>
                    <DigestText value={activeProof.token_id} head={12} tail={8} />
                </div>
                <div class="flex flex-col items-start gap-1.5">
                    {#each activeProof.types as type (type.id)}
                        <TypeChip {type} />
                    {:else}
                        <p class="help-text">This proof has no type.</p>
                    {/each}
                </div>
            </header>

            <section class="nested-block rounded-md bg-muted p-3 sm:p-4">
                <dl class="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-[7rem_1fr]">
                    <dt class="text-muted-foreground">Owner</dt>
                    <dd class="min-w-0"><DigestText value={activeProof.owner_ergotree} head={10} tail={8} /></dd>
                    <dt class="text-muted-foreground">Supply</dt>
                    <dd class="tabular-nums">{activeProof.total_amount.toLocaleString()} tokens</dd>
                </dl>
            </section>

            <details class="group rounded-md border text-sm">
                <summary
                    class="flex min-h-11 cursor-pointer list-none items-center gap-1 px-3 font-medium [&::-webkit-details-marker]:hidden"
                >
                    <span class="transition-transform group-open:rotate-90" aria-hidden="true">›</span>
                    Types and descriptors ({activeProof.types.length})
                </summary>
                <div class="space-y-4 border-t p-3">
                    {#each activeProof.types as type (type.id)}
                        <div class="space-y-2">
                            <TypeChip {type} />
                            {#if type.description}<p class="help-text">{type.description}</p>{/if}
                            {#if type.tags?.length}
                                <ul class="flex flex-wrap gap-1" aria-label="Tags">
                                    {#each type.tags as tag}
                                        <li class="badge border-border bg-muted text-muted-foreground">{tag}</li>
                                    {/each}
                                </ul>
                            {/if}
                            <p class="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                                Type id (blake2b-256 of the formal)
                                <DigestText value={type.id} head={12} tail={8} />
                            </p>
                            {#if type.prose}
                                <p class="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{type.prose}</p>
                            {/if}
                            <!-- svelte-ignore a11y-no-noninteractive-tabindex -->
                            <pre
                                class="max-h-40 overflow-auto rounded-md bg-muted p-2 font-mono text-xs"
                                tabindex="0"
                                aria-label="Formal">{type.formal}</pre>
                        </div>
                    {/each}
                </div>
            </details>

            <div class="flex flex-wrap items-end justify-between gap-2">
                <div class="min-w-0 flex-1 basis-72">
                    <SegmentedTabs
                        label="Opinions of this proof"
                        value={activeTab}
                        items={[
                            {
                                id: "boxes",
                                label: "Opinions given",
                                sub: "What this proof says",
                                count: activeProof.current_boxes.length,
                            },
                            {
                                id: "pointedBy",
                                label: "Opinions received",
                                sub: "Who points to it",
                                count: referringBoxes.length,
                            },
                        ]}
                        on:change={(e) => setTab(e.detail)}
                    />
                </div>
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

            <div
                role="tabpanel"
                aria-labelledby={`tab-${activeTab}`}
                class="space-y-3"
            >
                {#if items.length === 0}
                    <EmptyState
                        title={activeTab === "boxes"
                            ? "No opinions yet"
                            : "Nobody points to this proof"}
                        description={activeTab === "boxes"
                            ? "Opinions appear when the owner publishes boxes under this proof."
                            : "A proof is pointed to when an opinion of another proof has this proof id as its object. Opinions of types you have not added in Types are hidden."}
                    />
                {:else}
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
                                disabled={items.length <= 1}
                                on:click={prevItem}
                            >
                                <ChevronLeft class="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <span class="text-sm tabular-nums text-muted-foreground" aria-live="polite">
                                Opinion {carouselIndex + 1} of {items.length}
                            </span>
                            <Button
                                variant="outline"
                                size="icon-sm"
                                aria-label="Next opinion"
                                disabled={items.length <= 1}
                                on:click={nextItem}
                            >
                                <ChevronRight class="h-4 w-4" aria-hidden="true" />
                            </Button>
                        </div>
                    {/if}
                    <ul class="space-y-3">
                        {#each visible as it (it.box.box_id)}
                            <li>
                                <ReputationCard
                                    box={it.box}
                                    variant={it.source ? "incoming" : "outgoing"}
                                    source={it.source}
                                    totalAmount={(it.source ?? activeProof).total_amount}
                                    {proofs}
                                    openable={isOpenable(it)}
                                    on:open={() => openItem(it)}
                                />
                            </li>
                        {/each}
                    </ul>
                {/if}
            </div>
        {/if}
    </Dialog.Content>
</Dialog.Root>
