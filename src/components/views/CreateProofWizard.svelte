<script lang="ts">
    import { create_proof } from "$lib/create_proof";
    import { explorer_uri } from "$lib/store";
    import { PROOF_DESCRIPTION_TYPE_ID } from "$lib/descriptors";
    import { currentPage } from "../../routes/navigation";
    import { Button } from "$lib/components/ui/button/index.js";
    import { Input } from "$lib/components/ui/input/index.js";
    import { DigestText, Callout } from "$lib/components/ui/descriptor";
    import WizardShell from "./WizardShell.svelte";

    export let connected: boolean;

    let currentStep = 1;
    const totalSteps = 3;
    const stepNames = [
        "Supply of the proof",
        "Describe the proof (optional)",
        "Review and sign",
    ];
    const stepLabels = ["Supply", "Description", "Sign"];

    // The reserve box of a proof always holds an opinion of this type: the description of
    // the proof by its owner. The type is not a choice.
    const type_id: string = PROOF_DESCRIPTION_TYPE_ID;
    let token_amount: number = 1000000;
    let data: object | string | null = null;
    let contentString: string = "";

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
        token_amount = 1000000;
        contentString = "";
        errorMessage = "";
        successMessage = "";
        txId = "";
    }

    async function handleSubmit() {
        isLoading = true;
        errorMessage = "";
        successMessage = "";
        txId = "";

        if (token_amount <= 0) {
            errorMessage = "Please enter a supply greater than 0.";
            isLoading = false;
            return;
        }

        try {
            const id = await create_proof(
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

    $: amountValid = Number.isFinite(token_amount) && token_amount > 0;
    $: canNext = currentStep === 1 ? amountValid : true;
    $: why = "Enter a supply greater than 0 to continue.";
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

    {#if currentStep === 2}
        <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
                <label class="field-label" for="content-data">Description (plain text or JSON)</label>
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
                Optional. The description goes inside the proof (R9), for example a
                name and a theme. If it is valid JSON it is stored as JSON,
                otherwise as text.
            </p>
        </div>
    {/if}

    {#if currentStep === 3}
        <dl class="card-surface grid gap-3 text-sm sm:grid-cols-[9rem_1fr]">
            <dt class="text-muted-foreground">Type</dt>
            <dd class="min-w-0 space-y-1">
                Description of the proof (proof-description)
                <div class="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    Type id <DigestText value={type_id} head={12} tail={8} />
                </div>
            </dd>
            <dt class="text-muted-foreground">Object</dt>
            <dd>Itself. This proof is its own profile (R5 = its own id).</dd>
            <dt class="text-muted-foreground">Supply</dt>
            <dd class="font-medium">{Number(token_amount).toLocaleString()} tokens</dd>
            <dt class="text-muted-foreground">Description</dt>
            <dd class="min-w-0">
                {#if contentString}
                    <span class="badge mr-1 border-border bg-muted text-muted-foreground">{contentKind}</span>
                    <span class="block max-h-32 overflow-auto whitespace-pre-wrap font-mono text-xs [overflow-wrap:anywhere]">{contentString}</span>
                {:else}
                    <span class="text-muted-foreground">None</span>
                {/if}
            </dd>
        </dl>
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
                <Button type="submit" class="w-full sm:w-auto" disabled={isLoading || !amountValid}>
                    Sign and create proof
                </Button>
            {/if}
        {/if}
    </svelte:fragment>
</WizardShell>
