<script lang="ts">
    // Props: positive (boolean; callers pass the correct value, not the raw
    // `polarization` field), showText=true.
    import ThumbsUp from "lucide-svelte/icons/thumbs-up";
    import ThumbsDown from "lucide-svelte/icons/thumbs-down";

    export let positive: boolean;
    export let showText = true;
</script>

<span
    class="badge {positive
        ? 'border-positive/30 bg-positive-bg text-positive-text'
        : 'border-negative/30 bg-negative-bg text-negative-text'}"
    role="img"
    aria-label={positive ? "Positive opinion" : "Negative opinion"}
    title={positive ? "Positive: supports the object" : "Negative: opposes the object"}
>
    {#if positive}
        <ThumbsUp class="h-3 w-3" aria-hidden="true" />
    {:else}
        <ThumbsDown class="h-3 w-3" aria-hidden="true" />
    {/if}
    {#if showText}<span aria-hidden="true">{positive ? "Positive" : "Negative"}</span>{/if}
</span>
