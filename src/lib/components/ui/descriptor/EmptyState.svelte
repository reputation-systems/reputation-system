<script lang="ts">
    // Props: title, description?; slots: icon, actions. Explain WHY it is empty
    // and offer an action in the `actions` slot.
    export let title: string;
    export let description: string | undefined = undefined;
</script>

<div
    class="flex flex-col items-center gap-3 rounded-[var(--radius)] border border-dashed border-border p-8 text-center"
    role="status"
>
    {#if $$slots.icon}
        <div
            class="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-amber-text"
        >
            <slot name="icon" />
        </div>
    {/if}
    <h3 class="text-base font-semibold">{title}</h3>
    {#if description}<p class="help-text max-w-prose">{description}</p>{/if}
    {#if $$slots.actions}
        <div class="mt-1 flex flex-wrap items-center justify-center gap-2"><slot name="actions" /></div>
    {/if}
</div>
