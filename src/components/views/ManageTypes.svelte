<script lang="ts">
    import { onMount } from "svelte";
    import { registerType } from "$lib/store";
    import {
        parseDescriptor,
        serializeDescriptor,
        formalValue,
        isProofPointer,
        OPINION_TYPE_CLASS_ID,
        REPUTATION_PROOF_ID_CONCEPT_ID,
    } from "$lib/descriptors";
    import type { OpinionType } from "$lib/ReputationProof";
    import {
        PageShell,
        PageHeader,
        DigestText,
        ClassBadge,
        Callout,
        EmptyState,
    } from "$lib/components/ui/descriptor";
    import { Button } from "$lib/components/ui/button";
    import Search from "lucide-svelte/icons/search";
    import Plus from "lucide-svelte/icons/plus";
    import Library from "lucide-svelte/icons/library";
    import ChevronRight from "lucide-svelte/icons/chevron-right";

    export let types: Map<string, OpinionType>;

    // A type has no deployment: its id is the digest of its formal. The tags and the prose
    // give context to a person and are not a part of the id.
    let newTags = "";
    let newProse = "";
    const FORMAL_TEMPLATE = `name=\nclass=${OPINION_TYPE_CLASS_ID}\nabout=\nobject=\ncontent=`;
    let newFormal = FORMAL_TEMPLATE;
    let creationError = "";
    let creationSuccess: { name: string; id: string } | null = null;

    let query = "";
    let classFilter: "all" | "opinion" | "proof-pointer" = "all";
    let editorOpen = true;

    // On small screens the editor starts closed when there is a list to read.
    onMount(() => {
        if (window.innerWidth < 1024 && types.size > 0) editorOpen = false;
    });

    function descriptorText(): string {
        return serializeDescriptor({
            tags: newTags.split(",").map((t) => t.trim()).filter(Boolean),
            prose: newProse,
            formal: newFormal.replace(/\n+$/, ""),
        });
    }

    // The id that the formal gives, shown live before the user adds it.
    $: preview = (() => {
        void newTags, newProse, newFormal;
        if (!newFormal.trim()) return { digest: "", cls: "", error: "" };
        try {
            const d: any = parseDescriptor(descriptorText());
            return { digest: d.digest as string, cls: (d.class as string) ?? "", error: "" };
        } catch (e: any) {
            return { digest: "", cls: "", error: e?.message || "The descriptor is not valid." };
        }
    })();
    $: known = preview.digest ? types.get(preview.digest) : undefined;
    // A proof pointer is a line of the formal, so it is in the id and every reader sees it:
    // its line object is the id of the concept reputation-proof-id.
    $: isPointer = isProofPointer(newFormal);
    function setPointer(on: boolean) {
        const lines = newFormal.split("\n");
        const value = on ? REPUTATION_PROOF_ID_CONCEPT_ID : "";
        const at = lines.findIndex((l) => l.startsWith("object="));
        if (at < 0) lines.push(`object=${value}`);
        else lines[at] = `object=${value}`;
        newFormal = lines.join("\n");
    }

    // The name of a type is the `name=` line of the formal: it is in the id. The tags only
    // help to find the type.
    $: formalName = formalValue(newFormal, "name").trim();
    $: formalClass = preview.cls.trim();
    $: classOk = formalClass === OPINION_TYPE_CLASS_ID;
    // The id is shown when the formal says what the type is, not for the empty template.
    $: showId = !!preview.digest && !!formalName;
    $: canAdd = showId && classOk && !!newTags.trim() && !!newProse.trim();
    $: whyDisabled = preview.error
        ? "Fix the formal to add the type."
        : !formalName
          ? "Fill name= in the formal: it names the type and is part of the id."
          : !classOk
            ? "The class of a type must be opinion-type."
            : !newTags.trim()
              ? "Add at least one tag."
              : !newProse.trim()
                ? "Add the prose."
                : "";

    function addType() {
        creationError = "";
        creationSuccess = null;
        try {
            const type = registerType(descriptorText());
            creationSuccess = { name: type.name, id: type.id };
            newTags = newProse = "";
            newFormal = FORMAL_TEMPLATE;
        } catch (e: any) {
            creationError = e.message || "The descriptor is not valid.";
        }
    }

    function keyLines(formal: string): { key: string; value: string }[] {
        return formal
            .split("\n")
            .map((l) => l.trim())
            .filter(Boolean)
            .map((l) => {
                const i = l.indexOf("=");
                return i < 0 ? { key: l, value: "" } : { key: l.slice(0, i), value: l.slice(i + 1) };
            });
    }

    $: list = Array.from(types.values()).filter((t) => {
        if (classFilter === "opinion" && t.isRepProof) return false;
        if (classFilter === "proof-pointer" && !t.isRepProof) return false;
        const q = query.trim().toLowerCase();
        if (!q) return true;
        return (
            t.name.toLowerCase().includes(q) ||
            t.id.toLowerCase().startsWith(q) ||
            t.tags.some((g) => g.toLowerCase().includes(q))
        );
    });

    const filters = [
        { id: "all", label: "All" },
        { id: "opinion", label: "Opinion types" },
        { id: "proof-pointer", label: "Proof pointers" },
    ] as const;

    function clearFilters() {
        query = "";
        classFilter = "all";
    }
</script>

<PageShell width="default">
    <PageHeader
        title="Types"
        subtitle="A type is the blake2b-256 digest of the formal of a descriptor (R4 of every proof). No token, no deployment."
    />

    <Callout tone="info">
        Anyone can publish any formal. A reader only uses opinions whose formal it knows. Types are kept in this browser only.
    </Callout>

    <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-start">
        <!-- Editor (first on mobile as a disclosure, right column on desktop) -->
        <section class="card-surface order-1 space-y-4 lg:order-2" aria-labelledby="add-type-title">
            <details bind:open={editorOpen} class="group lg:[&>summary]:pointer-events-none">
                <summary
                    class="flex cursor-pointer list-none items-center justify-between gap-2 rounded-sm [&::-webkit-details-marker]:hidden"
                >
                    <h2 id="add-type-title" class="section-title">Add a type</h2>
                    <ChevronRight
                        class="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 lg:hidden"
                        aria-hidden="true"
                    />
                </summary>

                <form class="mt-4 space-y-4" on:submit|preventDefault={addType}>
                    <p class="help-text">
                        Write a descriptor: tags, prose and formal. Only the formal is in the id.
                    </p>

                    <div class="space-y-1.5">
                        <label class="field-label flex items-center justify-between gap-2" for="type-tags">
                            <span>Tags</span>
                            <span class="badge bg-muted text-muted-foreground">not in the id</span>
                        </label>
                        <input
                            id="type-tags"
                            class="flex h-11 w-full rounded-md border border-input bg-background px-3 text-base sm:h-10 sm:text-sm"
                            bind:value={newTags}
                            placeholder="trust, review, my-topic"
                            required
                            autocomplete="off"
                            aria-describedby="type-tags-help"
                        />
                        <p id="type-tags-help" class="help-text">Comma separated words to find the type. Not in the id.</p>
                    </div>

                    <div class="space-y-1.5">
                        <label class="field-label flex items-center justify-between gap-2" for="type-prose">
                            <span>Prose</span>
                            <span class="badge bg-muted text-muted-foreground">not in the id</span>
                        </label>
                        <textarea
                            id="type-prose"
                            class="flex w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm"
                            bind:value={newProse}
                            placeholder="One or two sentences: what an opinion of this type means and when to give it."
                            required
                            rows="4"
                            aria-describedby="type-prose-help"
                        ></textarea>
                        <p id="type-prose-help" class="help-text">For people: what the type is for, in context.</p>
                    </div>

                    <div class="space-y-1.5">
                        <label class="field-label flex items-center justify-between gap-2" for="type-formal">
                            <span>Formal</span>
                            <span class="badge bg-primary/15 text-amber-text">in the id</span>
                        </label>
                        <textarea
                            id="type-formal"
                            class="flex w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-base sm:text-sm"
                            bind:value={newFormal}
                            required
                            rows="6"
                            spellcheck="false"
                            autocapitalize="off"
                            autocomplete="off"
                            aria-invalid={preview.error ? "true" : undefined}
                            aria-describedby="type-formal-help{preview.error ? ' type-formal-error' : ''}"
                        ></textarea>
                        <p id="type-formal-help" class="help-text">
                            Lines of <span class="font-mono">key=value</span>. Fill <span class="font-mono">name=</span>; the class is the id of <span class="font-mono">opinion-type</span> (already in the template). The id is the digest of this text.
                        </p>
                        {#if preview.error}
                            <p id="type-formal-error" class="text-sm text-negative-text" role="alert">
                                {preview.error}
                            </p>
                        {/if}
                    </div>

                    <div class="flex items-start gap-3">
                        <input
                            type="checkbox"
                            id="is-reputation-proof"
                            class="mt-1 h-5 w-5 shrink-0 accent-primary"
                            checked={isPointer}
                            on:change={(e) => setPointer(e.currentTarget.checked)}
                            aria-describedby="is-rep-help"
                        />
                        <div class="space-y-0.5">
                            <label for="is-reputation-proof" class="field-label">
                                This is a proof pointer: the object is the id of another proof
                            </label>
                            <p id="is-rep-help" class="help-text">
                                The reputation is computed by following the object to that proof. It writes the id of the concept reputation-proof-id in the line object of the formal, so it is in the id and every reader sees it.
                            </p>
                        </div>
                    </div>

                    <div class="nested-block space-y-2 rounded-md bg-muted p-3" aria-live="polite">
                        <div class="field-label">Type id (R4)</div>
                        {#if showId}
                            <DigestText value={preview.digest} head={12} tail={8} />
                            <div class="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                                <span>Class</span>
                                <span class="badge bg-muted font-mono text-muted-foreground">{formalClass === OPINION_TYPE_CLASS_ID ? "opinion-type" : formalClass || "none"}</span>
                                <ClassBadge kind={isPointer ? "proof-pointer" : "opinion"} />
                            </div>
                        {:else}
                            <p class="help-text">Fill name= in the formal to see the id. It updates as you type.</p>
                        {/if}
                        {#if known}
                            <Callout tone="info">Already known as {known.name}. Adding it again keeps one entry.</Callout>
                        {/if}
                    </div>

                    <div class="space-y-2">
                        <Button type="submit" disabled={!canAdd} class="w-full sm:w-auto">
                            <Plus class="mr-1.5 h-4 w-4" aria-hidden="true" />
                            Add type
                        </Button>
                        {#if !canAdd && whyDisabled}
                            <p class="help-text">{whyDisabled}</p>
                        {/if}
                    </div>

                    {#if creationError}
                        <Callout tone="danger">{creationError}</Callout>
                    {/if}
                    {#if creationSuccess}
                        <Callout tone="success" title="Type added">
                            <span class="block">{creationSuccess.name}</span>
                            <DigestText value={creationSuccess.id} />
                            <span class="block">Saved in this browser only.</span>
                        </Callout>
                    {/if}
                </form>
            </details>
        </section>

        <!-- Known types -->
        <section class="order-2 min-w-0 space-y-4 lg:order-1" aria-labelledby="known-types-title">
            <div class="flex flex-wrap items-center gap-2">
                <h2 id="known-types-title" class="section-title">Known types</h2>
                <span class="badge bg-muted text-muted-foreground">{list.length} of {types.size}</span>
            </div>

            <div class="space-y-2">
                <div class="relative">
                    <label class="sr-only" for="type-search">Search types by name, tag or id</label>
                    <Search
                        class="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground sm:top-3"
                        aria-hidden="true"
                    />
                    <input
                        id="type-search"
                        type="search"
                        bind:value={query}
                        placeholder="Search by name, tag or id"
                        autocomplete="off"
                        spellcheck="false"
                        class="flex h-11 w-full rounded-md border border-input bg-background pl-9 pr-3 text-base sm:h-10 sm:text-sm"
                    />
                </div>
                <div class="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by class">
                    {#each filters as f}
                        <button
                            type="button"
                            aria-pressed={classFilter === f.id}
                            on:click={() => (classFilter = f.id)}
                            class="min-h-[44px] shrink-0 rounded-full border px-4 text-sm sm:min-h-9 {classFilter === f.id
                                ? 'border-primary bg-primary/15 font-medium text-amber-text'
                                : 'border-border text-muted-foreground hover:text-foreground'}"
                        >
                            {f.label}
                        </button>
                    {/each}
                </div>
            </div>

            {#if types.size === 0}
                <EmptyState
                    title="No types in this browser yet"
                    description="Add a descriptor, or paste a formal you got from someone. Only opinions whose type you know are shown."
                >
                    <Library slot="icon" class="h-5 w-5" aria-hidden="true" />
                </EmptyState>
            {:else if list.length === 0}
                <EmptyState title="No types match" description="Try another name, tag or id prefix, or another class.">
                    <Button slot="actions" variant="outline" type="button" on:click={clearFilters}>Clear filters</Button>
                </EmptyState>
            {:else}
                <ul class="space-y-3">
                    {#each list as type (type.id)}
                        {@const extraTags = type.tags.slice(1)}
                        <li class="card-surface space-y-3">
                            <div class="flex flex-wrap items-start justify-between gap-2">
                                <h3 class="min-w-0 text-base font-semibold [overflow-wrap:anywhere]">{type.name}</h3>
                                <ClassBadge kind={type.isRepProof ? "proof-pointer" : "opinion"} />
                            </div>
                            {#if type.description}
                                <p class="help-text line-clamp-2">{type.description}</p>
                            {/if}
                            {#if extraTags.length > 0}
                                <ul class="flex flex-wrap gap-1.5" aria-label="Tags">
                                    {#each extraTags as tag}
                                        <li class="badge bg-muted text-muted-foreground">{tag}</li>
                                    {/each}
                                </ul>
                            {/if}
                            <DigestText value={type.id} label="Type id" />

                            <details class="group">
                                <summary
                                    class="flex min-h-[44px] cursor-pointer list-none items-center gap-1.5 rounded-sm text-sm text-muted-foreground hover:text-foreground sm:min-h-0 [&::-webkit-details-marker]:hidden"
                                >
                                    <ChevronRight
                                        class="h-4 w-4 transition-transform group-open:rotate-90"
                                        aria-hidden="true"
                                    />
                                    Tags, prose and formal
                                </summary>
                                <div class="mt-2 space-y-3">
                                    <div>
                                        <div class="section-title">Tags</div>
                                        <p class="text-sm [overflow-wrap:anywhere]">{type.tags.join(", ") || "None"}</p>
                                    </div>
                                    <div>
                                        <div class="section-title">Prose (not in the id)</div>
                                        {#if type.prose}
                                            <p class="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{type.prose}</p>
                                        {:else}
                                            <p class="help-text">None</p>
                                        {/if}
                                    </div>
                                    <div>
                                        <div class="section-title">Formal (in the id)</div>
                                        <dl class="nested-block space-y-1 rounded-md bg-muted p-3 font-mono text-xs">
                                            {#each keyLines(type.formal) as line}
                                                <div class="[overflow-wrap:anywhere]">
                                                    <dt class="inline text-muted-foreground">{line.key}=</dt>
                                                    <dd class="inline">{line.value}</dd>
                                                </div>
                                            {/each}
                                        </dl>
                                    </div>
                                </div>
                            </details>
                        </li>
                    {/each}
                </ul>
            {/if}
        </section>
    </div>
</PageShell>
