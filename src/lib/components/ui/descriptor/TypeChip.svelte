<script lang="ts">
    // Props: type? (OpinionType | null), digest? (type id when type unknown),
    // showClass=true, showDigest=true, compact=false, href (link for unknown
    // types, default "types").
    // Known: name + class badge + short digest + copy. Unknown: dashed chip.
    import type { OpinionType } from "$lib/ReputationProof";
    import ClassBadge from "./ClassBadge.svelte";
    import DigestText from "./DigestText.svelte";
    import { navigateToTypes } from "./nav";

    export let type: OpinionType | null | undefined = undefined;
    export let digest: string | undefined = undefined;
    export let showClass = true;
    export let showDigest = true;
    export let compact = false;
    export let href: string | undefined = "types";

    $: id = type?.id ?? digest ?? "";
    $: name = type?.name || type?.tags?.[0] || "Type";
    $: kind = type?.isRepProof ? "proof-pointer" : "opinion";
</script>

{#if type}
    <span
        class="type-chip inline-flex max-w-full min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 {compact
            ? 'text-xs'
            : 'text-sm'}"
        title={type.description || name}
    >
        <span class="min-w-0 max-w-[16rem] truncate font-semibold text-foreground">{name}</span>
        {#if showClass}<ClassBadge {kind} />{/if}
        {#if showDigest && id}<DigestText value={id} head={8} tail={0} />{/if}
    </span>
{:else}
    <span
        class="type-chip inline-flex max-w-full min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-md border border-dashed border-border px-2 py-0.5 {compact
            ? 'text-xs'
            : 'text-sm'}"
        title="Not in your types. Add its descriptor in Types to read it."
    >
        <span class="font-medium text-muted-foreground">Unknown type</span>
        {#if showDigest && id}<DigestText value={id} head={8} tail={0} />{/if}
        {#if href}
            <a
                href={`#${href}`}
                class="text-xs underline underline-offset-2 text-amber-text"
                on:click|preventDefault={() => navigateToTypes(href)}>Add in Types</a
            >
        {/if}
    </span>
{/if}
