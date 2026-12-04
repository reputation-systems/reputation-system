<script lang="ts">
    // Props: value (object / R5 text), selfId? (own proof id), proofs? (Map of
    // known proofs by token id). Event: openProof (detail = proof id).
    // Cases: self -> "This profile" chip; known proof -> pointer chip button;
    // 64-hex unknown -> "Proof id (not loaded)" + digest; else plain text.
    import { createEventDispatcher } from "svelte";
    import ArrowRight from "lucide-svelte/icons/arrow-right";
    import DigestText from "./DigestText.svelte";

    export let value: string;
    export let selfId: string | undefined = undefined;
    export let proofs: Map<string, unknown> | undefined = undefined;

    const dispatch = createEventDispatcher<{ openProof: string }>();
    const HEX64 = /^[0-9a-fA-F]{64}$/;

    $: isSelf = !!selfId && value === selfId;
    $: known = !isSelf && !!proofs && proofs.has(value);
    $: hex = HEX64.test(value);
</script>

{#if isSelf}
    <span class="badge border-border bg-muted text-foreground">This profile</span>
{:else if known}
    <button
        type="button"
        class="badge relative border-pointer/30 bg-pointer-bg text-pointer-text hover:bg-pointer/20 before:absolute before:-inset-1.5 before:content-['']"
        title={`Open proof ${value}`}
        aria-label={`Open proof ${value}`}
        on:click|stopPropagation={() => dispatch("openProof", value)}
    >
        <ArrowRight class="h-3 w-3" aria-hidden="true" />
        <span class="font-mono tabular-nums">{value.slice(0, 8)}</span>
    </button>
{:else if hex}
    <span class="inline-flex max-w-full flex-wrap items-center gap-x-1.5">
        <span class="text-xs text-muted-foreground">Proof id (not loaded)</span>
        <DigestText {value} />
    </span>
{:else}
    <span class="block max-w-full truncate" title={value}>{value}</span>
{/if}
