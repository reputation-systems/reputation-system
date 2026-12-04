<script lang="ts">
    // Props: tone ('info'|'success'|'danger'|'warning'), title?; default slot
    // = body. role="alert" for danger, "status" otherwise.
    import Info from "lucide-svelte/icons/info";
    import CircleCheck from "lucide-svelte/icons/circle-check";
    import CircleAlert from "lucide-svelte/icons/circle-alert";
    import TriangleAlert from "lucide-svelte/icons/triangle-alert";

    export let tone: "info" | "success" | "danger" | "warning" = "info";
    export let title: string | undefined = undefined;

    const styles = {
        info: "border-l-info bg-info-bg text-info-text",
        success: "border-l-positive bg-positive-bg text-positive-text",
        danger: "border-l-negative bg-negative-bg text-negative-text",
        warning: "border-l-warning bg-warning-bg text-warning-text",
    };
</script>

<div
    class="flex gap-3 rounded-md border-l-[3px] p-3 text-sm {styles[tone]}"
    role={tone === "danger" ? "alert" : "status"}
>
    <span class="mt-0.5 shrink-0">
        {#if tone === "success"}<CircleCheck class="h-4 w-4" aria-hidden="true" />
        {:else if tone === "danger"}<CircleAlert class="h-4 w-4" aria-hidden="true" />
        {:else if tone === "warning"}<TriangleAlert class="h-4 w-4" aria-hidden="true" />
        {:else}<Info class="h-4 w-4" aria-hidden="true" />{/if}
    </span>
    <div class="min-w-0 flex-1 space-y-1 [overflow-wrap:anywhere]">
        {#if title}<p class="font-semibold">{title}</p>{/if}
        <div><slot /></div>
    </div>
</div>
