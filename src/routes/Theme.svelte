<script lang="ts">
    import Sun from "lucide-svelte/icons/sun";
    import Moon from "lucide-svelte/icons/moon";

    import { toggleMode, mode } from "mode-watcher";
    import { Button } from "$lib/components/ui/button/index.js";

    $: isDark = $mode === "dark";
</script>

<!-- Direct light/dark toggle: one click flips the theme. The label says what
     the button will do, so it is state-aware. -->
<Button
    on:click={toggleMode}
    variant="outline"
    size="icon-sm"
    aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
    title={isDark ? "Switch to light theme" : "Switch to dark theme"}
>
    <Sun
        class="h-[1.1rem] w-[1.1rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0"
        aria-hidden="true"
    />
    <Moon
        class="absolute h-[1.1rem] w-[1.1rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100"
        aria-hidden="true"
    />
</Button>
