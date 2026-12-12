<script lang="ts">
    import { create_opinion } from "$lib/create_opinion";
    import { objectFromText } from "$lib/utils";
    import { explorer_uri } from "$lib/store";
    import type { RPBox, ReputationProof } from "$lib/ReputationProof";
    import { currentPage } from "../../routes/navigation";
    import { Button } from "$lib/components/ui/button/index.js";
    import { Input } from "$lib/components/ui/input/index.js";
    import {
        TypeChip,
        DigestText,
        EmptyState,
        Callout,
        LockBadge,
        PolarityBadge,
        PointerText,
    } from "$lib/components/ui/descriptor";
    import Send from "lucide-svelte/icons/send";
    import ThumbsUp from "lucide-svelte/icons/thumbs-up";
    import ThumbsDown from "lucide-svelte/icons/thumbs-down";
    import WizardShell from "./WizardShell.svelte";

    export let proofs: Map<string, ReputationProof>;
    export let connected: boolean;

    // --- WIZARD STATE ---
    let currentStep = 1;
    const totalSteps = 6;

    // --- FORM DATA ---
    let proof_to_update_id: string = "";
    let object_to_assign: string = "";
    let token_amount: number = 100;
    let is_negative: boolean = false;
    let data: object | string | null = null;
    let is_locked: boolean = false;
    let contentString: string = "";

    // --- UI STATE ---
    let isLoading = false;
    let errorMessage = "";
    let successMessage = "";
    let lastTx = "";

    const stepNames = [
        "Select the proof",
        "Object of the opinion (R5)",
        "Weight and polarity",
        "Add content (optional)",
        "Lock (R6)",
        "Review and sign",
    ];
    const stepLabels = ["Proof", "Object", "Weight", "Content", "Lock", "Sign"];
    const HEX64 = /^[0-9a-fA-F]{64}$/;

    // --- REACTIVE LOGIC ---
    $: selectedProof = proof_to_update_id
        ? proofs.get(proof_to_update_id)
        : null;

    // Encuentra la caja principal (que se apunta a sí misma) para gastar los tokens.
    let spendable_box: RPBox | undefined;
    $: {
        if (selectedProof) {
            spendable_box = selectedProof.current_boxes.find(
                (box) => box.object_pointer === selectedProof?.token_id,
            );
        } else {
            spendable_box = undefined;
        }
    }

    function nextStep() {
        if (currentStep < totalSteps) currentStep++;
    }
    function prevStep() {
        if (currentStep > 1) currentStep--;
    }

    async function handleSubmit() {
        isLoading = true;
        errorMessage = "";
        successMessage = "";

        if (!selectedProof || !object_to_assign || token_amount <= 0) {
            errorMessage = "Please fill in all required fields.";
            isLoading = false;
            return;
        }

        // Validar que la caja desde la que gastamos tokens exista.
        if (!spendable_box) {
            errorMessage =
                "The selected proof has no unassigned tokens available to create a new opinion.";
            isLoading = false;
            return;
        }

        // Validar que la cantidad no exceda los tokens disponibles en esa caja.
        if (token_amount > spendable_box.token_amount) {
            errorMessage = `The amount cannot exceed the available supply in the main box (${spendable_box.token_amount}).`;
            isLoading = false;
            return;
        }

        try {
            const txId = await create_opinion(
                $explorer_uri,
                token_amount,
                selectedProof.types[0].id,
                objectFromText(object_to_assign, !!selectedProof.types[0].isRepProof),
                !is_negative,
                data,
                is_locked,
                spendable_box,
            );

            if (txId) {
                successMessage = "Opinion sent.";
                lastTx = String(txId);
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

    function reset() {
        currentStep = 1;
        proof_to_update_id = "";
        object_to_assign = "";
        token_amount = 100;
        is_negative = false;
        contentString = "";
        is_locked = false;
        errorMessage = "";
        successMessage = "";
        lastTx = "";
    }

    $: spendableProofs = Array.from(proofs.values()).filter((p) => p.can_be_spend);
    $: usedType = selectedProof?.types?.[0];
    $: needsProofId = !!usedType?.isRepProof;
    $: objectTrim = object_to_assign.trim();
    $: objectValid = !!objectTrim && (!needsProofId || HEX64.test(objectTrim));
    $: amountValid =
        Number.isFinite(token_amount) &&
        token_amount > 0 &&
        (!spendable_box || token_amount <= spendable_box.token_amount);
    $: canNext =
        currentStep === 1
            ? !!proof_to_update_id && !!spendable_box
            : currentStep === 2
              ? objectValid
              : currentStep === 3
                ? amountValid
                : true;
    $: why =
        currentStep === 1
            ? !proof_to_update_id
                ? "Choose a proof to continue."
                : "This proof has no free supply."
            : currentStep === 2
              ? needsProofId
                  ? "Enter a 64-character proof id to continue."
                  : "Enter an object to continue."
              : "Enter a weight between 1 and the free supply.";
    $: contentKind = !contentString.trim()
        ? ""
        : typeof data === "object" && data !== null
          ? "JSON"
          : "Text";
    $: pct =
        selectedProof && selectedProof.total_amount > 0 && token_amount > 0
            ? (token_amount / selectedProof.total_amount) * 100
            : 0;

</script>

<WizardShell
    step={currentStep}
    total={totalSteps}
    stepName={stepNames[currentStep - 1]}
    labels={stepLabels}
    {canNext}
    whyDisabled={why}
    busy={isLoading}
    on:next={nextStep}
    on:prev={prevStep}
    on:submit={handleSubmit}
>
    {#if currentStep === 1}
        {#if spendableProofs.length === 0}
            <EmptyState
                title="No proof can give an opinion yet"
                description="None of your proofs has free supply, or you do not own any. Create a proof first, then come back."
            >
                <Send slot="icon" class="h-5 w-5" aria-hidden="true" />
                <Button slot="actions" type="button" variant="outline" on:click={() => currentPage.set("create")}>Create a proof</Button>
            </EmptyState>
        {:else}
            <div class="space-y-1.5">
                <label class="field-label" for="proof-select">Your proof<span class="ml-1 text-destructive" aria-hidden="true">*</span></label>
                <select
                    id="proof-select"
                    class="h-11 w-full rounded-md border border-input bg-background px-3 text-base sm:text-sm"
                    bind:value={proof_to_update_id}
                    required
                    aria-describedby="proof-help"
                >
                    <option value="" disabled>Choose one of your proofs</option>
                    {#each spendableProofs as proof (proof.token_id)}
                        <option value={proof.token_id}>
                            {proof.types[0]?.name ?? "Unknown type"} - {proof.token_id.slice(0, 8)} (supply {proof.total_amount})
                        </option>
                    {/each}
                </select>
                <p id="proof-help" class="help-text">The opinion is paid from the free supply of this proof.</p>
            </div>
        {/if}
        {#if selectedProof}
            <div class="card-surface space-y-2 text-sm">
                <p class="help-text">The new opinion will use this type:</p>
                {#if usedType}<TypeChip type={usedType} />{/if}
                {#if selectedProof.types.length > 1}
                    <p class="help-text">
                        This proof has {selectedProof.types.length} types. Opinions always use the first one.
                    </p>
                {/if}
                <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span class="flex items-center gap-1.5 text-muted-foreground">Proof id <DigestText value={selectedProof.token_id} /></span>
                    <span class="text-muted-foreground">Total supply <strong class="text-foreground">{selectedProof.total_amount.toLocaleString()}</strong></span>
                    {#if spendable_box}
                        <span class="text-muted-foreground">Free supply <strong class="text-foreground">{spendable_box.token_amount.toLocaleString()}</strong></span>
                    {/if}
                </div>
            </div>
            {#if !spendable_box}
                <Callout tone="warning">This proof has no free supply. You cannot add new opinions with it.</Callout>
            {/if}
        {/if}
    {/if}

    {#if currentStep === 2}
        <div class="space-y-1.5">
            <label class="field-label" for="object-assign-input">Object<span class="ml-1 text-destructive" aria-hidden="true">*</span></label>
            <Input
                id="object-assign-input"
                type="text"
                class={needsProofId || HEX64.test(objectTrim) ? "font-mono" : ""}
                bind:value={object_to_assign}
                placeholder={needsProofId ? "64-hex proof id" : "URL, hash, text or a proof id"}
                spellcheck="false"
                autocomplete="off"
                list="known-proofs"
                required
                aria-required="true"
                aria-invalid={objectTrim && !objectValid ? "true" : undefined}
                aria-describedby="object-help object-err"
            />
            <datalist id="known-proofs">
                {#each Array.from(proofs.values()) as p (p.token_id)}
                    <option value={p.token_id}>{p.types[0]?.name ?? "Proof"} - {p.token_id.slice(0, 8)}</option>
                {/each}
            </datalist>
            <p id="object-help" class="help-text">
                {#if needsProofId}
                    This type points to another proof. The object must be a proof id (64 hex characters).
                {:else}
                    What is this opinion about? Text, a URL, a hash, or the id of another proof (a proof pointer).
                {/if}
            </p>
            <p id="object-err" class="text-sm text-negative-text" role="alert">
                {#if objectTrim && !objectValid}The object must be a 64-character hex proof id.{/if}
            </p>
        </div>
        {#if objectTrim}
            <div class="nested-block flex flex-wrap items-center gap-2 rounded-md bg-muted p-3 text-sm">
                <span class="text-muted-foreground">Will be read as</span>
                {#if proofs.has(objectTrim) || HEX64.test(objectTrim)}
                    <span class="badge border-pointer/30 bg-pointer-bg text-pointer-text">Proof pointer</span>
                {:else}
                    <span class="badge border-border bg-background text-muted-foreground">Free object</span>
                {/if}
                <span class="min-w-0"><PointerText value={objectTrim} selfId={selectedProof?.token_id} {proofs} /></span>
            </div>
        {/if}
    {/if}

    {#if currentStep === 3}
        <div class="space-y-1.5">
            <label class="field-label" for="token-amount">
                Weight (tokens assigned to this opinion)<span class="ml-1 text-destructive" aria-hidden="true">*</span>
            </label>
            <div class="flex gap-2">
                <Input
                    id="token-amount"
                    type="number"
                    inputmode="numeric"
                    bind:value={token_amount}
                    min="1"
                    max={spendable_box?.token_amount}
                    step="1"
                    required
                    aria-required="true"
                    aria-describedby="weight-help"
                />
                {#if spendable_box}
                    <Button type="button" variant="outline" class="h-11" on:click={() => (token_amount = spendable_box?.token_amount ?? token_amount)}>Max</Button>
                {/if}
            </div>
            <p id="weight-help" class="help-text">
                {#if spendable_box}
                    Free supply: {spendable_box.token_amount.toLocaleString()}.
                {/if}
                {#if pct}This is {parseFloat(pct.toFixed(3))}% of the total supply of the proof.{/if}
            </p>
            {#if amountValid === false && spendable_box && token_amount > spendable_box.token_amount}
                <p class="text-sm text-negative-text" role="alert">The weight cannot exceed the free supply.</p>
            {/if}
        </div>
        <div class="space-y-1.5">
            <span class="field-label" id="polarity-label">Polarity</span>
            <div role="radiogroup" aria-labelledby="polarity-label" class="grid gap-2 sm:grid-cols-2">
                <button
                    type="button"
                    role="radio"
                    aria-checked={!is_negative}
                    class="flex min-h-11 items-center gap-2 rounded-[var(--radius)] border p-3 text-left text-sm {!is_negative ? 'border-primary bg-primary/10' : 'bg-card hover:border-muted-foreground/40'}"
                    on:click={() => (is_negative = false)}
                >
                    <ThumbsUp class="h-4 w-4 shrink-0 text-positive-text" aria-hidden="true" />
                    <span><strong class="block">Positive</strong><span class="text-muted-foreground">Supports the object</span></span>
                </button>
                <button
                    type="button"
                    role="radio"
                    aria-checked={is_negative}
                    class="flex min-h-11 items-center gap-2 rounded-[var(--radius)] border p-3 text-left text-sm {is_negative ? 'border-primary bg-primary/10' : 'bg-card hover:border-muted-foreground/40'}"
                    on:click={() => (is_negative = true)}
                >
                    <ThumbsDown class="h-4 w-4 shrink-0 text-negative-text" aria-hidden="true" />
                    <span><strong class="block">Negative</strong><span class="text-muted-foreground">Opposes the object</span></span>
                </button>
            </div>
        </div>
    {/if}

    {#if currentStep === 4}
        <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
                <label class="field-label" for="content-data">Content (plain text or JSON)</label>
                {#if contentKind}<span class="badge border-border bg-muted text-muted-foreground">{contentKind}</span>{/if}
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
            <p id="content-help" class="help-text">Optional. The content goes inside the opinion (R9).</p>
        </div>
    {/if}

    {#if currentStep === 5}
        <div class="card-surface space-y-3">
            <div class="flex items-start justify-between gap-3">
                <div class="space-y-1">
                    <label class="field-label" for="lock-switch">Lock this opinion</label>
                    <p id="lock-help" class="help-text">
                        Locked: nobody, not even you, can unlock this opinion, change its mode or flip its polarity.
                        Unlocked: you can still change them.
                    </p>
                </div>
                <button
                    id="lock-switch"
                    type="button"
                    role="switch"
                    aria-checked={is_locked}
                    aria-describedby="lock-help"
                    class="relative mt-1 inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors before:absolute before:-inset-2 before:content-[''] {is_locked ? 'border-primary bg-primary' : 'bg-muted'}"
                    on:click={() => (is_locked = !is_locked)}
                >
                    <span class="inline-block h-5 w-5 rounded-full bg-background shadow transition-transform {is_locked ? 'translate-x-6' : 'translate-x-1'}"></span>
                </button>
            </div>
            <LockBadge locked={is_locked} />
        </div>
        {#if is_locked}
            <Callout tone="warning">Locking is permanent. Check everything before you sign.</Callout>
        {/if}
    {/if}

    {#if currentStep === 6}
        <dl class="card-surface grid gap-3 text-sm sm:grid-cols-[9rem_1fr]">
            <dt class="text-muted-foreground">Proof</dt>
            <dd class="min-w-0 space-y-1">
                {#if selectedProof}<DigestText value={selectedProof.token_id} />{/if}
            </dd>
            <dt class="text-muted-foreground">Type used</dt>
            <dd>{#if usedType}<TypeChip type={usedType} />{/if}</dd>
            <dt class="text-muted-foreground">Object</dt>
            <dd class="min-w-0"><PointerText value={objectTrim} selfId={selectedProof?.token_id} {proofs} /></dd>
            <dt class="text-muted-foreground">Polarity</dt>
            <dd><PolarityBadge positive={!is_negative} /></dd>
            <dt class="text-muted-foreground">Weight</dt>
            <dd class="font-medium">{Number(token_amount).toLocaleString()} tokens{pct ? ` (${parseFloat(pct.toFixed(3))}%)` : ""}</dd>
            <dt class="text-muted-foreground">Content</dt>
            <dd class="min-w-0">
                {#if contentString}
                    <span class="badge mr-1 border-border bg-muted text-muted-foreground">{contentKind}</span>
                    <span class="block max-h-32 overflow-auto whitespace-pre-wrap font-mono text-xs [overflow-wrap:anywhere]">{contentString}</span>
                {:else}<span class="text-muted-foreground">None</span>{/if}
            </dd>
            <dt class="text-muted-foreground">Lock</dt>
            <dd><LockBadge locked={is_locked} /></dd>
        </dl>
    {/if}

    <svelte:fragment slot="final">
        {#if currentStep === totalSteps}
            {#if isLoading}
                <Callout tone="info">Sending transaction... Please check your wallet.</Callout>
            {:else if successMessage}
                <Callout tone="success" title={successMessage}>
                    <div class="flex flex-wrap items-center gap-1.5">
                        Transaction ID <DigestText value={lastTx} head={10} tail={8} />
                    </div>
                    <p>It can take a few blocks to show up in the explorer.</p>
                </Callout>
                <div class="flex flex-wrap gap-2">
                    <Button type="button" on:click={() => currentPage.set("profile")}>View my profile</Button>
                    <Button type="button" variant="outline" on:click={reset}>Add another opinion</Button>
                </div>
            {:else}
                {#if errorMessage}<Callout tone="danger">{errorMessage}</Callout>{/if}
                <Button type="submit" class="w-full sm:w-auto">Sign and update proof</Button>
            {/if}
        {/if}
    </svelte:fragment>
</WizardShell>
