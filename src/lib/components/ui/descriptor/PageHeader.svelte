<script lang="ts">
    // Props: title, subtitle?; slot: actions (right-aligned, wraps under the
    // title below sm). Renders the page's single <h1>.
    export let title: string;
    export let subtitle: string | undefined = undefined;
</script>

<div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
    <div class="min-w-0 space-y-1">
        <h1 class="page-title" tabindex="-1" id="page-title">{title}</h1>
        {#if subtitle}<p class="help-text">{subtitle}</p>{/if}
    </div>
    {#if $$slots.actions}
        <div class="flex flex-wrap items-center gap-2 sm:justify-end"><slot name="actions" /></div>
    {/if}
</div>
