<script lang="ts">
    import { create_profile } from "$lib/create_profile";
    import { explorer_uri } from "$lib/store";
    import type { OpinionType } from "$lib/ReputationProof";
    import { currentPage } from "../../routes/navigation";
    import { Button } from "$lib/components/ui/button/index.js";
    import { Input } from "$lib/components/ui/input/index.js";
    import {
        TypeChip,
        DigestText,
        EmptyState,
        Callout,
    } from "$lib/components/ui/descriptor";
    import Library from "lucide-svelte/icons/library";
    import Search from "lucide-svelte/icons/search";
    import WizardShell from "./WizardShell.svelte";

    export let connected: boolean;
    export let types: Map<string, OpinionType>;

    let currentStep = 1;
    const totalSteps = 4;
    const stepNames = [
        "Choose the type",
        "Supply of the proof",
        "Add content (optional)",
        "Review and sign",
    ];
    const stepLabels = ["Type", "Supply", "Content", "Sign"];

    let type_id: string = "";
    let token_amount: number = 1000000;
    let data: object | string | null = null;
    let contentString: string = "";
    let typeFilter = "";

    let isLoading = false;
    let errorMessage = "";
    let successMessage = "";
    let txId = "";

    function nextStep() {
        if (currentStep < totalSteps) currentStep++;
    }
    function prevStep() {
        if (currentStep > 1) currentStep--;
    }

    function reset() {
        currentStep = 1;
        type_id = "";
        token_amount = 1000000;
        contentString = "";
        typeFilter = "";
        errorMessage = "";
        successMessage = "";
        txId = "";
    }

    async function handleSubmit() {
        isLoading = true;
        errorMessage = "";
        successMessage = "";
        txId = "";

        if (!type_id || token_amount <= 0) {
            errorMessage =
                "Please fill in all required fields: type and supply.";
            isLoading = false;
            return;
        }

        try {
            const id = await create_profile(
                $explorer_uri,
                token_amount,
                type_id,
                data,
            );

            if (id) {
                txId = String(id);
                successMessage = "Proof created.";
            } else {
                errorMessage =
                    "Transaction was submitted, but no transaction ID was returned.";
            }
        } catch (e: any) {
            errorMessage = `Error sending transaction: ${e.message || e.info || "Unknown error. Check the console."}`;
            console.error(e);
        } finally {
            isLoading = false;
        }
    }

    $: {
        const value = contentString.trim();
        if (!value) {
            data = null;
        } else {
            try {
                data = JSON.parse(value);
            } catch (e) {
                data = value;
            }
        }
    }

    $: contentKind = !contentString.trim()
        ? ""
        : typeof data === "object" && data !== null
          ? "JSON"
          : "Text";
    $: contentBytes = new TextEncoder().encode(contentString).length;

    $: selectedType = type_id ? types.get(type_id) : null;
    $: typeList = Array.from(types.values());
    $: filteredTypes = typeFilter.trim()
        ? typeList.filter((t) =>
              `${t.name} ${t.description} ${t.tags.join(" ")} ${t.id}`
                  .toLowerCase()
                  .includes(typeFilter.trim().toLowerCase()),
          )
        : typeList;

    $: amountValid = Number.isFinite(token_amount) && token_amount > 0;
    $: canNext =
        currentStep === 1 ? !!type_id : currentStep === 2 ? amountValid : true;
    $: why =
        currentStep === 1
            ? "Choose a type to continue."
            : "Enter a supply greater than 0 to continue.";
</script>

<WizardShell
    step={currentStep}
    total={totalSteps}
    stepName={`${stepNames[currentStep - 1]}`}
    labels={stepLabels}
    {canNext}
    whyDisabled={why}
    busy={isLoading}
    on:next={nextStep}
    on:prev={prevStep}
    on:submit={handleSubmit}
>
    {#if currentStep === 1}
        <p class="help-text">
            The type tells readers how to read your proof. It is the blake2b-256
            digest of the formal of a descriptor. It needs no token and no
            deployment.
        </p>
        {#if types.size === 0}
            <EmptyState
                title="No types known in this browser yet"
                description="A type needs no deployment and no token. Add a descriptor in Types and it will appear here."
            >
                <Library slot="icon" class="h-5 w-5" aria-hidden="true" />
                <Button slot="actions" type="button" on:click={() => currentPage.set("types")}>
                    Go to Types
                </Button>
            </EmptyState>
        {:else}
            {#if types.size > 6}
                <div class="space-y-1.5">
                    <label class="field-label" for="type-filter">Find a type</label>
                    <div class="relative">
                        <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                        <Input id="type-filter" class="pl-9" bind:value={typeFilter} placeholder="Name, tag or id" autocomplete="off" />
                    </div>
                </div>
            {/if}
            <div role="radiogroup" aria-label="Type (descriptor)" class="space-y-2">
                {#each filteredTypes as type (type.id)}
                    {@const checked = type_id === type.id}
                    <div
                        class="rounded-[var(--radius)] border p-3 transition-colors {checked
                            ? 'border-primary bg-primary/5'
                            : 'bg-card hover:border-muted-foreground/40'}"
                    >
                        <label class="flex cursor-pointer items-start gap-3">
                            <input
                                type="radio"
                                name="type-choice"
                                class="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--primary))]"
                                value={type.id}
                                bind:group={type_id}
                            />
                            <span class="min-w-0 flex-1 space-y-1.5">
                                <TypeChip {type} />
                                {#if type.description}
                                    <span class="block text-sm text-muted-foreground">{type.description}</span>
                                {/if}
                                {#if type.tags.length > 1}
                                    <span class="flex flex-wrap gap-1">
                                        {#each type.tags.slice(1) as tag}
                                            <span class="badge border-border bg-muted text-muted-foreground">{tag}</span>
                                        {/each}
                                    </span>
                                {/if}
                            </span>
                        </label>
                        {#if checked}
                            <details class="nested-block mt-3 rounded-md bg-muted p-3 text-sm">
                                <summary class="cursor-pointer font-medium">What this type means</summary>
                                <div class="mt-2 space-y-2">
                                    {#if type.prose}<p class="whitespace-pre-wrap text-muted-foreground">{type.prose}</p>{/if}
                                    <p class="field-label">Formal</p>
                                    <pre class="mono-digest max-h-48 overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere]">{type.formal}</pre>
                                </div>
                            </details>
                        {/if}
                    </div>
                {:else}
                    <p class="help-text">No type matches "{typeFilter}".</p>
                {/each}
            </div>
        {/if}
    {/if}

    {#if currentStep === 2}
        <div class="space-y-1.5">
            <label class="field-label" for="token-amount">
                Total supply (tokens issued with this proof)<span class="ml-1 text-destructive" aria-hidden="true">*</span>
            </label>
            <Input
                id="token-amount"
                type="number"
                inputmode="numeric"
                bind:value={token_amount}
                min="1"
                step="1"
                required
                aria-required="true"
                aria-describedby="supply-help"
            />
            <p id="supply-help" class="help-text">
                These tokens carry the weight of the proof. You can spread them
                over opinions later.
            </p>
        </div>
    {/if}

    {#if currentStep === 3}
        <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
                <label class="field-label" for="content-data">Content (plain text or JSON)</label>
                {#if contentKind}
                    <span class="flex items-center gap-2 text-xs text-muted-foreground">
                        <span class="badge border-border bg-muted">{contentKind}</span>
                        {contentBytes} bytes
                    </span>
                {/if}
            </div>
            <textarea
                id="content-data"
                class="min-h-[10rem] w-full resize-y rounded-md border border-input bg-background p-3 font-mono text-base sm:text-sm"
                rows="8"
                spellcheck="false"
                bind:value={contentString}
                aria-describedby="content-help"
                placeholder="Enter plain text or a valid JSON object..."
            />
            <p id="content-help" class="help-text">
                Optional. The content goes inside the proof (R9). If it is valid
                JSON it is stored as JSON, otherwise as text.
            </p>
        </div>
    {/if}

    {#if currentStep === 4}
        <dl class="card-surface grid gap-3 text-sm sm:grid-cols-[9rem_1fr]">
            <dt class="text-muted-foreground">Type</dt>
            <dd class="min-w-0 space-y-1">
                {#if selectedType}
                    <TypeChip type={selectedType} />
                    <div class="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        Type id <DigestText value={selectedType.id} head={12} tail={8} />
                    </div>
                {:else}
                    <TypeChip digest={type_id} />
                {/if}
            </dd>
            <dt class="text-muted-foreground">Object</dt>
            <dd>Itself. This proof is its own profile (R5 = its own id).</dd>
            <dt class="text-muted-foreground">Supply</dt>
            <dd class="font-medium">{Number(token_amount).toLocaleString()} tokens</dd>
            <dt class="text-muted-foreground">Content</dt>
            <dd class="min-w-0">
                {#if contentString}
                    <span class="badge mr-1 border-border bg-muted text-muted-foreground">{contentKind}</span>
                    <span class="block max-h-32 overflow-auto whitespace-pre-wrap font-mono text-xs [overflow-wrap:anywhere]">{contentString}</span>
                {:else}
                    <span class="text-muted-foreground">None</span>
                {/if}
            </dd>
        </dl>
        <p class="help-text">
            The type is the digest of the formal. Anyone can use it, and readers
            only count opinions whose formal they know.
        </p>
    {/if}

    <svelte:fragment slot="final">
        {#if currentStep === totalSteps}
            {#if isLoading}
                <Callout tone="info">Sending transaction... Please check your wallet.</Callout>
            {:else if successMessage}
                <Callout tone="success" title={successMessage}>
                    <div class="flex flex-wrap items-center gap-1.5">
                        Transaction ID <DigestText value={txId} head={10} tail={8} />
                    </div>
                    <p>It can take a few blocks to show up in the explorer.</p>
                </Callout>
                <div class="flex flex-wrap gap-2">
                    <Button type="button" on:click={() => currentPage.set("profile")}>View my profile</Button>
                    <Button type="button" variant="outline" on:click={reset}>Create another</Button>
                </div>
            {:else}
                {#if errorMessage}
                    <Callout tone="danger">{errorMessage}</Callout>
                {/if}
                <Button type="submit" class="w-full sm:w-auto" disabled={isLoading || !type_id || !amountValid}>
                    Sign and create proof
                </Button>
            {/if}
        {/if}
    </svelte:fragment>
</WizardShell>
