<script lang="ts">
  // Label of an edge (one opinion box): polarity icon + share + lock.
  // Click or Enter copies the box id. Props are display only.
  import ThumbsUp from "lucide-svelte/icons/thumbs-up";
  import ThumbsDown from "lucide-svelte/icons/thumbs-down";
  import Lock from "lucide-svelte/icons/lock";
  import Check from "lucide-svelte/icons/check";

  export let data: any;

  $: positive = !!data?.polarization;
  $: locked = !!data?.is_locked;
  $: digest = data?.content_mode === "id";
  $: desc = `${positive ? "Positive" : "Negative"} opinion, ${data?.proportion}% of the proof${locked ? ", locked" : ", unlocked"}${digest ? ", content stored as a digest" : ""}. Press Enter to copy the box id.`;

  let copied = false;
  let timer: ReturnType<typeof setTimeout>;
  async function copy() {
    const id = data?.box_id;
    if (!id) return;
    try {
      await navigator.clipboard.writeText(id);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = id;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    copied = true;
    clearTimeout(timer);
    timer = setTimeout(() => (copied = false), 1500);
  }
</script>

<button
  type="button"
  class="edge-badge nodrag nopan inline-flex items-center gap-1 whitespace-nowrap rounded-md border bg-card px-1.5 py-1 text-[0.6875rem] font-semibold leading-none shadow-card
    {positive
    ? 'border-[hsl(var(--edge-pos))] text-positive-text'
    : 'border-dashed border-[hsl(var(--edge-neg))] text-negative-text'}"
  aria-label={desc}
  title={copied ? "Copied" : `${desc}`}
  on:click|stopPropagation={copy}
>
  {#if copied}
    <Check class="h-3 w-3" aria-hidden="true" />
    <span>Copied</span>
  {:else}
    {#if positive}<ThumbsUp class="h-3 w-3" aria-hidden="true" />{:else}<ThumbsDown
        class="h-3 w-3"
        aria-hidden="true"
      />{/if}
    <span class="tabular-nums">{positive ? "" : "−"}{data?.proportion}%</span>
    {#if locked}<Lock class="h-3 w-3" aria-hidden="true" />{/if}
  {/if}
</button>
