<script lang="ts">
    // Props: width ('narrow' 720px | 'default' 1024px | 'wide' 1400px).
    // Wraps a page: centred, padded, children spaced 24px.
    export let width: "narrow" | "default" | "wide" = "default";
    const max = { narrow: "max-w-[720px]", default: "max-w-5xl", wide: "max-w-[1400px]" };
</script>

<div class="mx-auto w-full space-y-6 px-4 py-6 sm:px-6 {max[width]}">
    <slot />
</div>
