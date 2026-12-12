<script>export let width = "default";
const max = { narrow: "max-w-[720px]", default: "max-w-5xl", wide: "max-w-[1400px]" };
</script>

<div class="mx-auto w-full space-y-6 px-4 py-6 sm:px-6 {max[width]}">
    <slot />
</div>
