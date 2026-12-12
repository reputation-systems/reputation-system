<script>import Copy from "lucide-svelte/icons/copy";
import Check from "lucide-svelte/icons/check";
import { createEventDispatcher, onDestroy } from "svelte";
export let text;
export let label = "Copy";
export let size = "sm";
const dispatch = createEventDispatcher();
let copied = false;
let timer;
async function copy(e) {
  e.stopPropagation();
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch (_) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      ok = document.execCommand("copy");
      document.body.removeChild(ta);
    } catch (_2) {
      ok = false;
    }
  }
  if (ok) {
    copied = true;
    dispatch("copied", text);
    clearTimeout(timer);
    timer = setTimeout(() => copied = false, 1500);
  }
}
onDestroy(() => clearTimeout(timer));
</script>

<button
    type="button"
    class="relative inline-flex shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors before:absolute before:-inset-2 before:content-[''] hover:bg-muted hover:text-foreground {size ===
    'sm'
        ? 'h-7 w-7'
        : 'h-9 w-9'}"
    aria-label={copied ? "Copied" : label}
    title={copied ? "Copied" : label}
    on:click={copy}
>
    {#if copied}
        <Check class="h-3.5 w-3.5 text-positive-text" aria-hidden="true" />
    {:else}
        <Copy class="h-3.5 w-3.5" aria-hidden="true" />
    {/if}
</button>
<span class="sr-only" aria-live="polite" role="status">{copied ? "Copied" : ""}</span>
