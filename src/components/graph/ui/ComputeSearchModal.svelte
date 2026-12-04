<script lang="ts">
    import { compute, type ReputationProof } from "$lib/ReputationProof";
    import { TypeChip, DigestText } from "$lib/components/ui/descriptor";
    import { Button } from "$lib/components/ui/button/index.js";
    import { Input } from "$lib/components/ui/input/index.js";
    import ThumbsUp from "lucide-svelte/icons/thumbs-up";
    import ThumbsDown from "lucide-svelte/icons/thumbs-down";
    import Minus from "lucide-svelte/icons/minus";
    import ModalShell from "./ModalShell.svelte";

    // --- Component Props ---
    export let proof: ReputationProof;
    export let showModal: boolean;

    // --- Component State ---
    // The target object to compute the reputation for.
    let target_object_pointer: string = "";
    // Stores the result of the computation.
    let result: number | null = null;
    // The target that produced `result` (the input may change after).
    let computedFor = "";

    function close() {
        showModal = false;
        result = null; // Reset result when closing
    }

    function computeResult() {
        result = compute(proof, target_object_pointer);
        computedFor = target_object_pointer;
    }

    $: isPointerProof = proof.types.some((t) => t.isRepProof);
    $: anyOpinion =
        isPointerProof ||
        proof.current_boxes.some((b) => b.object_pointer === computedFor);
    $: barPct = result === null ? 50 : Math.max(0, Math.min(100, (result + 1) * 50));
</script>

<ModalShell bind:showModal title="Calculate reputation" maxWidth="max-w-lg" on:close={close}>
    <div slot="subtitle" class="flex flex-col gap-1">
        {#each proof.types as t (t.id)}
            <TypeChip type={t} compact />
        {/each}
        <DigestText value={proof.token_id} label="Proof id" head={10} tail={6} />
    </div>

    <form class="space-y-4" on:submit|preventDefault={computeResult}>
        <div class="space-y-1.5">
            <label for="target-input" class="field-label">Object (URL, hash or proof id)</label>
            <Input
                id="target-input"
                bind:value={target_object_pointer}
                placeholder="https://example.org, a hash or a proof id"
                spellcheck={false}
                autocomplete="off"
                aria-describedby="target-help"
            />
            <p id="target-help" class="help-text">
                Adds up the signed shares of this proof's opinions that point to this object.
            </p>
        </div>
        <div class="flex flex-col gap-2 sm:items-end">
            <Button type="submit" disabled={!target_object_pointer.trim()}>Calculate</Button>
            {#if !target_object_pointer.trim()}
                <p class="help-text">Enter an object to calculate.</p>
            {/if}
        </div>
    </form>

    <div aria-live="polite" class="mt-4">
        {#if result !== null}
            <div class="nested-block space-y-3">
                <div class="flex items-center gap-3">
                    <span
                        class="text-3xl font-semibold tabular-nums {result > 0
                            ? 'text-positive-text'
                            : result < 0
                              ? 'text-negative-text'
                              : 'text-muted-foreground'}"
                        >{result > 0 ? "+" : ""}{result.toFixed(4)}</span
                    >
                    <span
                        class="badge {result > 0
                            ? 'border-positive/30 bg-positive-bg text-positive-text'
                            : result < 0
                              ? 'border-negative/30 bg-negative-bg text-negative-text'
                              : 'border-border text-muted-foreground'}"
                    >
                        {#if result > 0}<ThumbsUp class="h-3 w-3" aria-hidden="true" />Positive
                        {:else if result < 0}<ThumbsDown class="h-3 w-3" aria-hidden="true" />Negative
                        {:else}<Minus class="h-3 w-3" aria-hidden="true" />{anyOpinion ? "Balanced" : "No opinions found"}{/if}
                    </span>
                </div>
                <div
                    class="relative h-2 rounded-full bg-border"
                    role="img"
                    aria-label="Score {result.toFixed(4)} on a scale from -1 to 1"
                >
                    <span class="absolute left-1/2 top-[-2px] h-3 w-px bg-muted-foreground"></span>
                    <span
                        class="absolute top-[-2px] h-3 w-3 -translate-x-1/2 rounded-full border-2 border-card {result >= 0
                            ? 'bg-positive'
                            : 'bg-negative'}"
                        style="left:{barPct}%"
                    ></span>
                </div>
                <div class="flex justify-between text-xs text-muted-foreground">
                    <span>-1 opposes</span><span>0</span><span>supports +1</span>
                </div>
                {#if result === 0 && !anyOpinion}
                    <p class="help-text">No opinions of this proof about this object.</p>
                {/if}
            </div>
        {/if}
    </div>

    <svelte:fragment slot="footer">
        <Button type="button" variant="outline" on:click={close}>Close</Button>
    </svelte:fragment>
</ModalShell>
