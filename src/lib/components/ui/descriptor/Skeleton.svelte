<script lang="ts">
    // Props: class. Loading placeholder; the caller wraps the group in
    // aria-busy="true".
    let className = "";
    export { className as class };
</script>

<div class="animate-pulse rounded bg-muted {className}" aria-hidden="true"></div>
