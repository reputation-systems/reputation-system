<script lang="ts">
  // Native <dialog> shell shared by the graph modals: tokens, labelled,
  // scrolls inside, full width under 640px, close button, Escape.
  // `showModal` is bound; `close` fires when the dialog is closed.
  import { createEventDispatcher } from "svelte";
  import X from "lucide-svelte/icons/x";

  export let showModal: boolean;
  export let title: string;
  export let maxWidth = "max-w-xl";

  const dispatch = createEventDispatcher();
  const titleId = `modal-title-${Math.random().toString(36).slice(2, 8)}`;
  let dialog: HTMLDialogElement;

  $: if (dialog && showModal && !dialog.open) dialog.showModal();

  $: if (dialog && !showModal && dialog.open) dialog.close();

  function onClose() {
    showModal = false;
    dispatch("close");
  }
</script>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
<dialog
  bind:this={dialog}
  aria-labelledby={titleId}
  class="m-auto w-[calc(100vw-2rem)] {maxWidth} rounded-xl border border-border bg-popover p-0 text-popover-foreground shadow-pop backdrop:bg-black/60 backdrop:backdrop-blur-[2px]"
  on:close={onClose}
  on:click|self={() => dialog.close()}
>
  <div role="presentation" class="max-h-[90dvh] overflow-y-auto p-4 sm:p-6" on:click|stopPropagation>
    <div class="mb-4 flex items-start gap-3">
      <div class="min-w-0 flex-1">
        <h2 id={titleId} class="text-lg font-semibold leading-tight">{title}</h2>
        <div class="mt-1.5 min-w-0"><slot name="subtitle" /></div>
      </div>
      <button
        type="button"
        class="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground before:absolute before:-inset-1"
        aria-label="Close"
        on:click={() => dialog.close()}
      >
        <X class="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
    <slot />
    {#if $$slots.footer}
      <div class="mt-6 flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <slot name="footer" />
      </div>
    {/if}
  </div>
</dialog>
