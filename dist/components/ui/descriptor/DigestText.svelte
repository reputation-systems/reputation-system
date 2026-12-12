<script>import CopyButton from "./CopyButton.svelte";
export let value;
export let head = 8;
export let tail = 6;
export let copy = true;
export let href = void 0;
export let label = void 0;
$:
  short = value && value.length > head + tail + 1 ? `${value.slice(0, head)}\u2026${tail > 0 ? value.slice(-tail) : ""}` : value;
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
