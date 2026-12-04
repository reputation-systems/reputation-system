<script lang="ts">
    import * as Dialog from "$lib/components/ui/dialog";
    import { Button } from "$lib/components/ui/button";
    import { Input } from "$lib/components/ui/input";
    import { Label } from "$lib/components/ui/label";
    import {
        web_explorer_uri_tx,
        web_explorer_uri_addr,
    } from "$lib/common/store";
    import {
        DEFAULT_EXPLORER_URI_TX,
        DEFAULT_EXPLORER_URI_ADDR,
    } from "$lib/common/constants";
    import { Settings, RotateCcw } from "lucide-svelte";

    export let open = false;

    // Local copies for editing
    let txUri = $web_explorer_uri_tx;
    let addrUri = $web_explorer_uri_addr;

    // Sync with stores when they change
    $: txUri = $web_explorer_uri_tx;
    $: addrUri = $web_explorer_uri_addr;

    $: invalid = [txUri, addrUri].some((u) => u && !/^https?:\/\//.test(u));

    function saveSettings() {
        if (invalid) return;
        web_explorer_uri_tx.set(txUri);
        web_explorer_uri_addr.set(addrUri);
        open = false;
    }

    function resetToDefaults() {
        txUri = DEFAULT_EXPLORER_URI_TX;
        addrUri = DEFAULT_EXPLORER_URI_ADDR;
    }

    function cancel() {
        // Reset to current store values
        txUri = $web_explorer_uri_tx;
        addrUri = $web_explorer_uri_addr;
        open = false;
    }
</script>

<!-- Explorer links editor. Settings now lives on the Settings page; this
     modal is kept as a compact form for callers that still mount it. -->
<Dialog.Root bind:open>
    <Dialog.Content class="sm:max-w-[600px]">
        <form on:submit|preventDefault={saveSettings} class="grid gap-4">
            <Dialog.Header>
                <Dialog.Title class="flex items-center gap-2">
                    <Settings class="h-5 w-5" aria-hidden="true" />
                    Explorer links
                </Dialog.Title>
                <Dialog.Description>
                    Web explorer used to open transactions and addresses.
                </Dialog.Description>
            </Dialog.Header>

            <div class="space-y-1.5">
                <Label for="tx-uri" class="field-label">Transaction URL</Label>
                <Input id="tx-uri" type="url" spellcheck="false" bind:value={txUri} placeholder={DEFAULT_EXPLORER_URI_TX} aria-describedby="tx-help" />
                <p id="tx-help" class="help-text">Example: {DEFAULT_EXPLORER_URI_TX}</p>
            </div>

            <div class="space-y-1.5">
                <Label for="addr-uri" class="field-label">Address URL</Label>
                <Input id="addr-uri" type="url" spellcheck="false" bind:value={addrUri} placeholder={DEFAULT_EXPLORER_URI_ADDR} aria-describedby="addr-help" />
                <p id="addr-help" class="help-text">Example: {DEFAULT_EXPLORER_URI_ADDR}</p>
            </div>

            {#if invalid}
                <p role="alert" class="text-sm text-negative-text">URLs must start with http:// or https://.</p>
            {/if}

            <Dialog.Footer class="gap-2">
                <Button variant="ghost" on:click={resetToDefaults} class="sm:mr-auto">
                    <RotateCcw class="mr-2 h-4 w-4" aria-hidden="true" />
                    Restore defaults
                </Button>
                <Button variant="outline" on:click={cancel}>Cancel</Button>
                <Button type="submit" disabled={invalid}>Apply</Button>
            </Dialog.Footer>
        </form>
    </Dialog.Content>
</Dialog.Root>
