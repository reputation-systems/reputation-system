<script lang="ts">
    // Props: items {id,label,sub?,count?}[], value (selected id), label (aria
    // label of the tablist). Event: change (detail = id). Arrow keys move.
    // Panels are the caller's: give them role="tabpanel" aria-labelledby={`tab-${id}`}.
    import { createEventDispatcher } from "svelte";

    export let items: { id: string; label: string; sub?: string; count?: number }[];
    export let value: string;
    export let label: string;

    const dispatch = createEventDispatcher<{ change: string }>();
    let list: HTMLElement;

    function select(id: string) {
        if (id !== value) dispatch("change", id);
    }
    function onKey(e: KeyboardEvent, i: number) {
        let n = -1;
        if (e.key === "ArrowRight") n = (i + 1) % items.length;
        else if (e.key === "ArrowLeft") n = (i - 1 + items.length) % items.length;
        else if (e.key === "Home") n = 0;
        else if (e.key === "End") n = items.length - 1;
        if (n < 0) return;
        e.preventDefault();
        select(items[n].id);
        (list.querySelectorAll<HTMLElement>('[role="tab"]')[n])?.focus();
    }
</script>

<div
    bind:this={list}
    role="tablist"
    aria-label={label}
    class="grid grid-cols-2 gap-x-1 border-b sm:flex sm:overflow-x-auto"
>
    {#each items as item, i (item.id)}
        {@const active = item.id === value}
        <button
            type="button"
            role="tab"
            id={`tab-${item.id}`}
            aria-selected={active}
            tabindex={active ? 0 : -1}
            class="-mb-px flex min-h-11 flex-col items-start justify-center border-b-2 px-3 py-2 text-left transition-colors sm:shrink-0 {active
                ? 'border-primary text-amber-text'
                : 'border-transparent text-muted-foreground hover:text-foreground'}"
            on:click={() => select(item.id)}
            on:keydown={(e) => onKey(e, i)}
        >
            <span class="flex items-center gap-1.5 text-sm font-medium">
                {item.label}
                {#if item.count !== undefined}
                    <span class="badge border-border bg-muted text-muted-foreground">{item.count}</span>
                {/if}
            </span>
            {#if item.sub}<span class="text-xs font-normal text-muted-foreground">{item.sub}</span>{/if}
        </button>
    {/each}
</div>
