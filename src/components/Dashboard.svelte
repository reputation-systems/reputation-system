<script lang="ts">
    import { createEventDispatcher } from "svelte";
    import type { ReputationProof } from "$lib/ReputationProof";
    import Plus from "lucide-svelte/icons/plus";
    import Search from "lucide-svelte/icons/search";
    import Calculator from "lucide-svelte/icons/calculator";
    import {
        PageShell,
        PageHeader,
        DigestText,
    } from "$lib/components/ui/descriptor";

    export let address: string;
    export let proofs: Map<string, ReputationProof>;

    const dispatch = createEventDispatcher();

    // Count of the proofs that were loaded (not only the ones you own).
    $: loadedProofCount = proofs.size;

    function handleNavigation(path: string) {
        dispatch("navigate", path);
    }

    const actions = [
        { path: "create-proof", label: "Create proof", icon: Plus },
        { path: "explore", label: "Explore proofs", icon: Search },
        { path: "calculate", label: "Calculate reputation", icon: Calculator },
    ];
</script>

<PageShell width="default">
    <PageHeader
        title="Dashboard"
        subtitle="Your address and the shortcuts to the main tasks."
    />

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section class="card-surface" aria-labelledby="dash-me">
            <h2 id="dash-me" class="section-title">Your reputation</h2>
            <dl class="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-[8rem_1fr]">
                <dt class="text-muted-foreground">Address</dt>
                <dd class="min-w-0"><DigestText value={address} head={10} tail={8} /></dd>
                <dt class="text-muted-foreground">Proofs loaded</dt>
                <dd class="tabular-nums">{loadedProofCount}</dd>
            </dl>
        </section>

        <section class="card-surface" aria-labelledby="dash-actions">
            <h2 id="dash-actions" class="section-title">Quick actions</h2>
            <div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {#each actions as a (a.path)}
                    <button
                        type="button"
                        class="flex min-h-11 flex-col items-center justify-center gap-2 rounded-md border bg-muted p-4 text-center text-sm font-medium transition-colors hover:border-primary"
                        on:click={() => handleNavigation(a.path)}
                    >
                        <svelte:component this={a.icon} class="h-5 w-5 text-amber-text" aria-hidden="true" />
                        {a.label}
                    </button>
                {/each}
            </div>
        </section>
    </div>
</PageShell>
