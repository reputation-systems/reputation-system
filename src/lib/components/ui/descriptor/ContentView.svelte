<script lang="ts">
    // Props: content (R9 value), mode? ('inline' | 'id'), digest? (hash when
    // only the digest is on-chain). Inline text/JSON, digest, or "None".
    import DigestText from "./DigestText.svelte";

    export let content: unknown = undefined;
    export let mode: "inline" | "id" | undefined = undefined;
    export let digest: string | undefined = undefined;

    const HEX64 = /^[0-9a-fA-F]{64}$/;

    $: text =
        content === null || content === undefined
            ? ""
            : typeof content === "string"
              ? content
              : JSON.stringify(content, null, 2);
    $: hashValue = digest ?? (HEX64.test(text.trim()) ? text.trim() : "");
    $: isDigest = mode === "id" || (mode !== "inline" && !!hashValue);
    $: json = (() => {
        if (!text) return null;
        try {
            const v = JSON.parse(text);
            return v !== null && typeof v === "object" ? JSON.stringify(v, null, 2) : null;
        } catch (_) {
            return null;
        }
    })();
</script>

{#if isDigest && (hashValue || text)}
    <div class="space-y-1">
        <div class="flex flex-wrap items-center gap-1.5">
            <span class="badge border-border bg-muted text-muted-foreground">Digest</span>
            <DigestText value={hashValue || text.trim()} />
        </div>
        <p class="text-xs text-muted-foreground">Content is stored off-chain</p>
    </div>
{:else if text}
    <div class="space-y-1">
        <span class="badge border-border bg-muted text-muted-foreground">{json ? "JSON" : "Text"}</span>
        {#if json}
            <!-- svelte-ignore a11y-no-noninteractive-tabindex -->
            <pre
                class="max-h-40 overflow-auto rounded-md bg-muted p-2 font-mono text-xs"
                tabindex="0">{json}</pre>
        {:else}
            <p class="max-h-40 overflow-auto whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{text}</p>
        {/if}
    </div>
{:else}
    <span class="text-sm text-muted-foreground">None</span>
{/if}
