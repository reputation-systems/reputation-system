<script lang="ts">
    // Props: locked (boolean), showText=true.
    import Lock from "lucide-svelte/icons/lock";
    import LockOpen from "lucide-svelte/icons/lock-open";

    export let locked: boolean;
    export let showText = true;

    $: desc = locked
        ? "Locked: the owner cannot unlock, change mode or flip polarity"
        : "Unlocked: the owner can still change it";
</script>

<span
    class="badge {locked
        ? 'border-locked/30 bg-locked-bg text-locked-text'
        : 'border-border bg-unlocked-bg text-unlocked-text'}"
    title={desc}
    aria-label={desc}
    role="img"
>
    {#if locked}
        <Lock class="h-3 w-3" aria-hidden="true" />
    {:else}
        <LockOpen class="h-3 w-3" aria-hidden="true" />
    {/if}
    {#if showText}<span aria-hidden="true">{locked ? "Locked" : "Unlocked"}</span>{/if}
</span>
