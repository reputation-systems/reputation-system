<script lang="ts">
    import { createEventDispatcher } from "svelte";
    import { updateReputationProofList } from "$lib/fetch";
    import { explorer_uri } from "$lib/store";
    import type { ReputationProof, OpinionType } from "$lib/ReputationProof";
    import {
        PageShell,
        PageHeader,
        SegmentedTabs,
        TypeChip,
        DigestText,
        PolarityBadge,
        LockBadge,
        PointerText,
        ContentView,
        EmptyState,
        Callout,
    } from "$lib/components/ui/descriptor";
    import { Button } from "$lib/components/ui/button/index.js";
    import { Input } from "$lib/components/ui/input/index.js";
    import SearchIcon from "lucide-svelte/icons/search";
    import X from "lucide-svelte/icons/x";
    import ChevronDown from "lucide-svelte/icons/chevron-down";
    import Network from "lucide-svelte/icons/network";
    import Loader from "lucide-svelte/icons/loader-circle";

    export let types: Map<string, OpinionType>;
    export let connected: boolean;

    const dispatch = createEventDispatcher();

    // --- Search State ---
    let searchMode: "text" | "type" = "text";
    let textInput: string = "";
    let selectedTypeId: string = "";

    let results: Map<string, ReputationProof> = new Map();
    let isLoading = false;
    let error = "";
    let hasSearched = false;

    // --- UI State ---
    let expandedDetails = new Set<string>();

    async function performSearch() {
        if (searchMode === "text" && !textInput) return;
        if (searchMode === "type" && !selectedTypeId) return;

        isLoading = true;
        hasSearched = true;
        error = "";
        results = new Map();
        expandedDetails.clear(); // Limpiar detalles al realizar una nueva búsqueda

        try {
            if (searchMode === "text") {
                if (searchMode === "text") {
                    const proofsFromApi = await updateReputationProofList(
                        $explorer_uri,
                        connected,
                        types,
                        null,
                    ); // todo, should use the search parameter.
                    const filteredResults = new Map<string, ReputationProof>();

                    for (const [key, proof] of proofsFromApi.entries()) {
                        const isMatch = proof.current_boxes.some((box) => {
                            if (
                                box.object_pointer &&
                                box.object_pointer.includes(textInput)
                            ) {
                                return true;
                            }

                            if (box.content) {
                                const contentAsString = JSON.stringify(
                                    box.content,
                                );
                                return contentAsString.includes(textInput);
                            }

                            return false;
                        });

                        if (isMatch) {
                            filteredResults.set(key, proof);
                        }
                    }
                    results = filteredResults;
                }
            } else {
                // searchMode === 'type'
                const proofsFromApi = await updateReputationProofList(
                    $explorer_uri,
                    connected,
                    types,
                    null,
                );

                const filteredResults = new Map<string, ReputationProof>();
                for (const [key, proof] of proofsFromApi.entries()) {
                    if (proof.types.some((t) => t.id === selectedTypeId)) {
                        filteredResults.set(key, proof);
                    }

                    if (
                        proof.current_boxes.some(
                            (box) => box.type.id === selectedTypeId,
                        )
                    ) {
                        filteredResults.set(key, proof);
                    }
                }
                results = filteredResults;
            }
        } catch (e) {
            console.error("Search failed:", e);
            error = "An error occurred during the search. Please try again.";
        } finally {
            isLoading = false;
        }
    }

    function viewInGraph(proof: ReputationProof) {
        dispatch("searchGraph", { tokenId: proof.token_id });
    }

    function clear() {
        textInput = "";
        selectedTypeId = "";
        results = new Map();
        error = "";
        hasSearched = false;
        expandedDetails.clear();
    }

    function toggleDetails(tokenId: string) {
        if (expandedDetails.has(tokenId)) {
            expandedDetails.delete(tokenId);
        } else {
            expandedDetails.add(tokenId);
        }
        expandedDetails = expandedDetails; // Forzar reactividad de Svelte
    }

    // Helper for dynamic messages
    $: currentQuery =
        searchMode === "text" ? textInput : types.get(selectedTypeId)?.name;
    $: typeList = Array.from(types.values());
    $: modeItems = [
        { id: "text", label: "Text", sub: "Object or content" },
        { id: "type", label: "Type", sub: "Browse by descriptor" },
    ];
    $: hasQuery = searchMode === "text" ? !!textInput : !!selectedTypeId;
    function pct(b: { token_amount: number }, total: number) {
        return total > 0 ? parseFloat(((b.token_amount / total) * 100).toFixed(3)) : 0;
    }
</script>

<PageShell width="default">
    <PageHeader
        title="Search"
        subtitle="Find proofs by the object or content of their opinions, or browse all proofs of one type."
    />

    <div class="card-surface space-y-4">
        <SegmentedTabs
            items={modeItems}
            value={searchMode}
            label="Search mode"
            on:change={(e) => (searchMode = e.detail === "type" ? "type" : "text")}
        />
        <form class="space-y-3" on:submit|preventDefault={performSearch} role="search" aria-labelledby="tab-{searchMode}">
            {#if searchMode === "text"}
                <div class="space-y-1.5">
                    <label class="field-label" for="search-text">Text to find</label>
                    <Input
                        id="search-text"
                        bind:value={textInput}
                        placeholder="Proof id, object, or text in the content"
                        disabled={isLoading}
                        spellcheck="false"
                        autocomplete="off"
                        aria-describedby="search-help"
                    />
                    <p id="search-help" class="help-text">Searches the object (R5) and the content (R9) of the opinions.</p>
                </div>
            {:else}
                <div class="space-y-1.5">
                    <label class="field-label" for="search-type">Type</label>
                    <select
                        id="search-type"
                        class="h-11 w-full rounded-md border border-input bg-background px-3 text-base sm:text-sm"
                        bind:value={selectedTypeId}
                        disabled={isLoading}
                        required
                        aria-describedby="search-help"
                    >
                        <option value="" disabled>Select a type</option>
                        {#each typeList as type (type.id)}
                            <option value={type.id}>{type.name} - {type.id.slice(0, 8)}</option>
                        {/each}
                    </select>
                    <p id="search-help" class="help-text">
                        {#if typeList.length === 0}
                            No types are known in this browser. Add a descriptor in Types first.
                        {:else}
                            Lists every proof that has opinions of this type.
                        {/if}
                    </p>
                </div>
            {/if}
            <div class="flex flex-wrap gap-2">
                <Button type="submit" class="flex-1 sm:flex-none" disabled={isLoading || !hasQuery}>
                    <SearchIcon class="mr-1.5 h-4 w-4" aria-hidden="true" /> Search
                </Button>
                {#if hasQuery && !isLoading}
                    <Button type="button" variant="outline" aria-label="Clear search" on:click={clear}>
                        <X class="mr-1.5 h-4 w-4" aria-hidden="true" /> Clear
                    </Button>
                {/if}
            </div>
        </form>
    </div>

    <div class="space-y-4">
        {#if isLoading}
            <div role="status" aria-live="polite" class="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                <Loader class="h-4 w-4 animate-spin" aria-hidden="true" /> Searching on-chain data...
            </div>
        {:else if error}
            <Callout tone="danger">{error}</Callout>
        {:else if results.size > 0}
            <h2 class="section-title" aria-live="polite">Results ({results.size})</h2>
            <ul class="space-y-3">
                {#each Array.from(results.values()) as result (result.token_id)}
                    {@const open = expandedDetails.has(result.token_id)}
                    <li class="card-surface space-y-3">
                        <div class="space-y-2">
                            <div class="flex flex-wrap gap-x-3 gap-y-1">
                                {#each result.types ?? [] as type (type.id)}
                                    <TypeChip {type} />
                                {:else}
                                    <span class="text-sm text-muted-foreground">No type known for this proof</span>
                                {/each}
                            </div>
                            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                                <span class="flex items-center gap-1.5">Proof id <DigestText value={result.token_id} head={10} tail={8} /></span>
                                <span>Total supply <strong class="text-foreground">{result.total_amount.toLocaleString()}</strong></span>
                            </div>
                        </div>
                        <div class="flex gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                class="flex-1 sm:flex-none"
                                aria-expanded={open}
                                aria-controls={`details-${result.token_id}`}
                                on:click={() => toggleDetails(result.token_id)}
                            >
                                <ChevronDown class="mr-1.5 h-4 w-4 transition-transform {open ? 'rotate-180' : ''}" aria-hidden="true" />
                                {open ? "Hide details" : "Details"}
                            </Button>
                            <Button type="button" size="sm" variant="outline" class="flex-1 sm:flex-none" on:click={() => viewInGraph(result)}>
                                <Network class="mr-1.5 h-4 w-4" aria-hidden="true" /> Open graph
                            </Button>
                        </div>

                        {#if open}
                            <div id={`details-${result.token_id}`} class="space-y-3 border-t pt-3">
                                {#if result.data && Object.keys(result.data).length > 0}
                                    <div class="space-y-1">
                                        <h3 class="section-title">Proof data (R9)</h3>
                                        <ContentView content={result.data} />
                                    </div>
                                {/if}

                                {#if result.current_boxes && result.current_boxes.length > 0}
                                    <h3 class="section-title">Opinions ({result.current_boxes.length})</h3>
                                    <ul class="space-y-2">
                                        {#each result.current_boxes as b (b.box_id)}
                                            <li class="nested-block space-y-2 rounded-md bg-muted p-3 text-sm">
                                                <div class="flex flex-wrap items-center gap-2">
                                                    <PolarityBadge positive={b.polarization} />
                                                    <LockBadge locked={b.is_locked} />
                                                    <span class="text-muted-foreground">
                                                        Weight <strong class="text-foreground">{pct(b, result.total_amount)}%</strong>
                                                        of the supply
                                                    </span>
                                                </div>
                                                <dl class="grid gap-x-3 gap-y-2 sm:grid-cols-[6rem_1fr]">
                                                    <dt class="text-muted-foreground">Box</dt>
                                                    <dd><DigestText value={b.box_id} /></dd>
                                                    <dt class="text-muted-foreground">Type</dt>
                                                    <dd class="min-w-0"><TypeChip type={b.type} /></dd>
                                                    <dt class="text-muted-foreground">Object</dt>
                                                    <dd class="min-w-0">
                                                        {#if b.object_pointer}
                                                            <PointerText
                                                                value={b.object_pointer}
                                                                selfId={result.token_id}
                                                                on:openProof={(e) => dispatch("searchGraph", { tokenId: e.detail })}
                                                            />
                                                        {:else}
                                                            <span class="text-muted-foreground">None</span>
                                                        {/if}
                                                    </dd>
                                                    <dt class="text-muted-foreground">Content</dt>
                                                    <dd class="min-w-0">
                                                        <ContentView content={b.content} mode={b.content_mode} digest={b.content_digest ?? undefined} />
                                                    </dd>
                                                </dl>
                                            </li>
                                        {/each}
                                    </ul>
                                {/if}
                            </div>
                        {/if}
                    </li>
                {/each}
            </ul>
        {:else if hasSearched}
            <EmptyState
                title={`No results for "${currentQuery ?? ""}"`}
                description="Only opinions whose formal is known in this browser are read. Check your query, or add the missing descriptor in Types."
            >
                <SearchIcon slot="icon" class="h-5 w-5" aria-hidden="true" />
            </EmptyState>
        {:else}
            <EmptyState
                title="Search the ledger"
                description="Paste a proof id or some text to find opinions about it, or switch to Type to browse every proof of a descriptor."
            >
                <SearchIcon slot="icon" class="h-5 w-5" aria-hidden="true" />
                <svelte:fragment slot="actions">
                    <Button type="button" variant="outline" size="sm" on:click={() => (searchMode = "type")}>Browse by type</Button>
                    <Button type="button" variant="outline" size="sm" on:click={() => { searchMode = "text"; document.getElementById("search-text")?.focus(); }}>Paste a proof id</Button>
                </svelte:fragment>
            </EmptyState>
        {/if}
    </div>
</PageShell>
