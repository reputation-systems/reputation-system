<script lang="ts">
  // One menu for nodes, objects and edges. Opens at client coordinates (x, y),
  // stays inside the viewport, closes on Escape / outside click / selection.
  // Keyboard: ArrowUp/Down, Home/End, Enter, Escape. Items are plain data.
  import { createEventDispatcher, onMount, tick } from "svelte";

  type Item = {
    label: string;
    icon?: any;
    onSelect: () => void;
    hint?: string;
  };

  export let x: number;
  export let y: number;
  export let title: string;
  export let items: Item[];

  const dispatch = createEventDispatcher();
  let el: HTMLDivElement;
  let left = x;
  let top = y;
  let opener: Element | null = null;

  const titleId = `ctx-title-${Math.random().toString(36).slice(2, 8)}`;

  onMount(async () => {
    opener = document.activeElement;
    await tick();
    const r = el.getBoundingClientRect();
    left = Math.max(8, Math.min(x, window.innerWidth - r.width - 8));
    top = Math.max(8, Math.min(y, window.innerHeight - r.height - 8));
    await tick();
    el.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  });

  function close(restore = true) {
    dispatch("close");
    if (restore && opener instanceof HTMLElement) opener.focus();
  }

  function select(item: Item) {
    close(false);
    item.onSelect();
  }

  function onKey(e: KeyboardEvent) {
    const btns = Array.from(
      el.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    );
    const i = btns.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      btns[(i + 1) % btns.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      btns[(i - 1 + btns.length) % btns.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      btns[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      btns[btns.length - 1]?.focus();
    } else if (e.key === "Tab") {
      e.preventDefault();
      close();
    }
  }

  function onOutside(e: Event) {
    if (el && !el.contains(e.target as Node)) close(false);
  }
</script>

<svelte:window on:pointerdown={onOutside} on:blur={() => close(false)} />

<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
<div
  bind:this={el}
  role="menu"
  aria-labelledby={titleId}
  tabindex="-1"
  class="fixed z-[2000] w-64 max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-pop"
  style="left:{left}px; top:{top}px"
  on:keydown={onKey}
  on:contextmenu|preventDefault
>
  <div class="border-b border-border bg-muted px-3 py-2">
    <div id={titleId} class="section-title">{title}</div>
    <div class="mt-1 min-w-0"><slot /></div>
  </div>
  <div class="p-1">
    {#each items as item}
      <button
        type="button"
        role="menuitem"
        class="flex min-h-[44px] w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-muted focus:bg-muted sm:min-h-[36px]"
        on:click={() => select(item)}
      >
        {#if item.icon}
          <svelte:component this={item.icon} class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        {/if}
        <span class="flex-1">{item.label}</span>
        {#if item.hint}<span class="text-xs text-muted-foreground">{item.hint}</span>{/if}
      </button>
    {/each}
  </div>
</div>
