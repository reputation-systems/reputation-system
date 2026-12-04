<script lang="ts">
    // Shared shell of the two wizards: stepper text, progressbar, step title
    // (h3, focused on step change), form (Enter advances), Previous/Next and a
    // "why disabled" hint. Events: next, prev, submit (last step only).
    import { createEventDispatcher, tick } from "svelte";
    import ArrowLeft from "lucide-svelte/icons/arrow-left";
    import ArrowRight from "lucide-svelte/icons/arrow-right";
    import { Button } from "$lib/components/ui/button/index.js";

    export let step: number;
    export let total: number;
    export let stepName: string;
    export let canNext = true;
    export let whyDisabled = "";
    export let busy = false;
    export let labels: string[] = [];

    const dispatch = createEventDispatcher<{ next: void; prev: void; submit: void }>();
    let heading: HTMLElement;
    let first = true;

    $: if (step) onStep();
    async function onStep() {
        if (first) {
            first = false;
            return;
        }
        await tick();
        heading?.focus();
    }

    function onSubmit() {
        if (busy) return;
        if (step < total) {
            if (canNext) dispatch("next");
        } else dispatch("submit");
    }
</script>

<form class="space-y-5" on:submit|preventDefault={onSubmit} novalidate>
    <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
            <p class="text-sm font-medium text-muted-foreground" aria-live="polite">
                Step {step} of {total}
            </p>
        </div>
        <div
            class="h-1.5 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Progress"
            aria-valuemin="1"
            aria-valuemax={total}
            aria-valuenow={step}
            aria-valuetext={`Step ${step} of ${total}: ${stepName}`}
        >
            <div class="h-full rounded-full bg-primary transition-[width]" style="width: {(step / total) * 100}%"></div>
        </div>
        {#if labels.length}
            <ol class="hidden justify-between gap-2 text-xs sm:flex">
                {#each labels as l, i}
                    <li
                        aria-current={i + 1 === step ? "step" : undefined}
                        class={i + 1 === step
                            ? "font-semibold text-amber-text"
                            : i + 1 < step
                              ? "text-foreground"
                              : "text-muted-foreground"}
                    >
                        {i + 1}. {l}
                    </li>
                {/each}
            </ol>
        {/if}
    </div>

    <h3 bind:this={heading} tabindex="-1" class="text-lg font-semibold outline-none">{stepName}</h3>

    <fieldset class="m-0 min-w-0 space-y-4 border-0 p-0" disabled={busy}>
        <slot />
    </fieldset>

    <div class="space-y-2 border-t pt-4">
        <div class="flex items-center gap-2" class:justify-between={step > 1} class:justify-end={step === 1}>
            {#if step > 1}
                <Button type="button" variant="outline" disabled={busy} on:click={() => dispatch("prev")}>
                    <ArrowLeft class="mr-1.5 h-4 w-4" aria-hidden="true" /> Previous
                </Button>
            {/if}
            {#if step < total}
                <Button type="submit" disabled={!canNext || busy} aria-describedby={!canNext && whyDisabled ? "wizard-why" : undefined}>
                    Next <ArrowRight class="ml-1.5 h-4 w-4" aria-hidden="true" />
                </Button>
            {/if}
        </div>
        {#if step < total && !canNext && whyDisabled}
            <p id="wizard-why" class="help-text text-right">{whyDisabled}</p>
        {/if}
        <slot name="final" />
    </div>
</form>
