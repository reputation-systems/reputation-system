<script lang="ts">
    // JSON editor. `value` is the last valid parsed value; `invalid` is true
    // while the text does not parse, so the parent can block submit.
    export let value: any = {};
    export let invalid = false;
    export let id = "json-input";
    export let describedby: string | undefined = undefined;

    let jsonInput = JSON.stringify(value, null, 2);
    let error: string | null = null;

    const handleInputChange = () => {
        try {
            const parsed = JSON.parse(jsonInput);
            error = null;
            invalid = false;
            value = parsed;
        } catch (err) {
            error = "Invalid JSON: fix it before you continue.";
            invalid = true;
        }
    };
</script>

<div class="space-y-1">
    <textarea
        {id}
        rows="5"
        class="flex min-h-[7rem] w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-base sm:text-sm placeholder:text-muted-foreground {error
            ? 'border-negative'
            : ''}"
        bind:value={jsonInput}
        on:input={handleInputChange}
        spellcheck="false"
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-error` : describedby}
        placeholder={"{ }"}
    ></textarea>
    {#if error}
        <p id="{id}-error" role="alert" class="text-sm text-negative-text">{error}</p>
    {/if}
</div>
