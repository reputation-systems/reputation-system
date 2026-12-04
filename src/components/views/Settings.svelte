<script lang="ts">
    import { explorer_uri as defaultExplorerUri } from "$lib/envs";
    import { types } from "$lib/store";
    import { currentPage } from "../../routes/navigation";
    import { PageShell, PageHeader, DigestText } from "$lib/components/ui/descriptor";
    import { Button } from "$lib/components/ui/button/index.js";
    import { Input } from "$lib/components/ui/input/index.js";
    import Lock from "lucide-svelte/icons/lock";

    export let address: string;
    export let network: string;
    export let explorerUri: string;
    export let fetchAll: boolean;
    export let computeDeepLevel: number;

    let draftExplorerUri = "";
    let syncedExplorerUri = "";
    let applied = false;

    function resetExplorerUri() {
        draftExplorerUri = defaultExplorerUri;
        applied = false;
    }

    function applyExplorerUri() {
        if (!uriValid || !uriChanged) return;
        explorerUri = draftExplorerUri.trim() || defaultExplorerUri;
        applied = true;
    }

    $: if (explorerUri !== syncedExplorerUri) {
        draftExplorerUri = explorerUri;
        syncedExplorerUri = explorerUri;
    }

    $: draftTrim = draftExplorerUri.trim();
    $: uriValid = (() => {
        if (!draftTrim) return true; // empty = default
        try {
            const u = new URL(draftTrim);
            return u.protocol === "https:" || u.protocol === "http:";
        } catch (_) {
            return false;
        }
    })();
    $: uriChanged = (draftTrim || defaultExplorerUri) !== explorerUri;
    $: if (uriChanged) applied = false;
    $: typeCount = $types?.size ?? 0;
</script>

<PageShell width="default">
    <PageHeader title="Settings" subtitle="Network, explorer and data preferences. They are kept in this browser." />

    <section class="card-surface space-y-5" aria-labelledby="net-title">
        <h2 id="net-title" class="section-title">Network</h2>

        <div class="space-y-1.5">
            <span class="field-label" id="address-label">Your address</span>
            {#if address}
                <div class="flex flex-wrap items-center gap-1.5" aria-labelledby="address-label">
                    <DigestText value={address} head={14} tail={10} />
                </div>
            {:else}
                <p class="help-text">No wallet connected.</p>
            {/if}
            <p class="help-text">The address of the connected wallet.</p>
        </div>

        <div class="space-y-1.5">
            <span class="field-label">Network</span>
            <p class="flex items-center gap-2 text-sm">
                <Lock class="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                {network === "ergo" ? "Ergo Mainnet" : network}
            </p>
            <p class="help-text">Fixed. Only Ergo Mainnet is supported.</p>
        </div>

        <form class="space-y-1.5" on:submit|preventDefault={applyExplorerUri} novalidate>
            <label class="field-label" for="explorer-uri-input">Explorer URL</label>
            <Input
                id="explorer-uri-input"
                type="url"
                class="font-mono"
                bind:value={draftExplorerUri}
                placeholder={defaultExplorerUri}
                spellcheck="false"
                autocomplete="off"
                aria-invalid={uriValid ? undefined : "true"}
                aria-describedby="explorer-help explorer-msg"
            />
            <p id="explorer-help" class="help-text">The Ergo explorer API the app reads proofs from. Empty uses the default.</p>
            <p id="explorer-msg" class="text-sm" role={uriValid ? "status" : "alert"}>
                {#if !uriValid}
                    <span class="text-negative-text">Enter a valid http(s) URL.</span>
                {:else if applied}
                    <span class="text-positive-text">Applied. Proofs are reloaded.</span>
                {/if}
            </p>
            <div class="flex flex-wrap gap-2 pt-1">
                <Button type="button" variant="outline" on:click={resetExplorerUri}>Reset default</Button>
                <Button type="submit" disabled={!uriValid || !uriChanged}>Apply</Button>
            </div>
        </form>
    </section>

    <section class="card-surface space-y-5" aria-labelledby="data-title">
        <h2 id="data-title" class="section-title">Data and performance</h2>

        <div class="flex items-start justify-between gap-4">
            <div class="min-w-0 space-y-1">
                <label class="field-label" for="fetch-all-check">Fetch all network proofs</label>
                <p id="fetch-all-help" class="help-text">Load every proof of the network on startup. It can be slow.</p>
            </div>
            <button
                id="fetch-all-check"
                type="button"
                role="switch"
                aria-checked={fetchAll}
                aria-describedby="fetch-all-help"
                class="relative mt-1 inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors before:absolute before:-inset-2 before:content-[''] {fetchAll ? 'border-primary bg-primary' : 'bg-muted'}"
                on:click={() => (fetchAll = !fetchAll)}
            >
                <span class="inline-block h-5 w-5 rounded-full bg-background shadow transition-transform {fetchAll ? 'translate-x-6' : 'translate-x-1'}"></span>
            </button>
        </div>

        <div class="flex items-start justify-between gap-4">
            <div class="min-w-0 space-y-1">
                <label class="field-label" for="deep-level-input">Graph compute depth</label>
                <p id="deep-help" class="help-text">How many levels (0 to 10) the graph calculation follows. Higher is more accurate but slower.</p>
            </div>
            <Input
                id="deep-level-input"
                class="w-20 shrink-0"
                type="number"
                inputmode="numeric"
                min="0"
                max="10"
                bind:value={computeDeepLevel}
                aria-describedby="deep-help"
            />
        </div>
    </section>

    <section class="card-surface space-y-3" aria-labelledby="types-title">
        <h2 id="types-title" class="section-title">Types</h2>
        <p class="text-sm">
            <strong>{typeCount}</strong> type{typeCount === 1 ? "" : "s"} known in this browser.
        </p>
        <p class="help-text">
            Types are descriptors stored in this browser. They need no deployment and no token.
        </p>
        <Button type="button" variant="outline" on:click={() => currentPage.set("types")}>Manage descriptors</Button>
    </section>
</PageShell>
