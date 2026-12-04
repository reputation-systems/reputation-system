<script lang="ts">
    // Props: value (full hex/id), head=8, tail=6, copy=true, href?, label?
    // Middle-ellipsis monospace digest with copy button. Full value in `title`
    // and in a visually-hidden span for screen readers.
    import CopyButton from "./CopyButton.svelte";

    export let value: string;
    export let head = 8;
    export let tail = 6;
    export let copy = true;
    export let href: string | undefined = undefined;
    export let label: string | undefined = undefined;

    $: short =
        value && value.length > head + tail + 1
            ? `${value.slice(0, head)}…${tail > 0 ? value.slice(-tail) : ""}`
            : value;
</script>

<span class="inline-flex max-w-full items-center gap-0.5 align-middle">
    {#if label}<span class="mr-1 text-xs text-muted-foreground">{label}</span>{/if}
    {#if href}
        <a
            {href}
            target="_blank"
            rel="noopener noreferrer"
            class="mono-digest rounded-sm underline-offset-2 hover:underline"
            title={value}
            aria-hidden="true">{short}</a
        >
    {:else}
        <span class="mono-digest" title={value} aria-hidden="true">{short}</span>
    {/if}
    <span class="sr-only">{value}</span>
    {#if copy && value}
        <CopyButton text={value} label={label ? `Copy ${label}` : "Copy"} />
    {/if}
</span>
