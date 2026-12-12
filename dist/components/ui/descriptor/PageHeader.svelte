<script>export let title;
export let subtitle = void 0;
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
