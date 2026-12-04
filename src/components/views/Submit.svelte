<script lang="ts">
    import CreateProofWizard from "./CreateProofWizard.svelte";
    import UpdateProofWizard from "./UpdateProofWizard.svelte";
    import type { ReputationProof, OpinionType } from "$lib/ReputationProof";
    import { PageShell, PageHeader, SegmentedTabs } from "$lib/components/ui/descriptor";

    export let proofs: Map<string, ReputationProof>;
    export let connected: boolean;
    export let types: Map<string, OpinionType>;

    let mode: "create" | "update" = "create";

    const items = [
        { id: "create", label: "Create proof", sub: "A new proof with its own supply" },
        { id: "update", label: "Give an opinion", sub: "Use the supply of a proof you own" },
    ];
</script>

<PageShell width="default">
    <PageHeader
        title="Submit"
        subtitle="Create a proof, or give an opinion with a proof you own. Signing happens in your wallet."
    />
    <SegmentedTabs {items} value={mode} label="What do you want to do" on:change={(e) => (mode = e.detail === "update" ? "update" : "create")} />

    <!-- Both panels stay mounted so switching tabs keeps the form state. -->
    <div class="card-surface" role="tabpanel" id="panel-create" aria-labelledby="tab-create" hidden={mode !== "create"}>
        <CreateProofWizard {connected} {types} />
    </div>
    <div class="card-surface" role="tabpanel" id="panel-update" aria-labelledby="tab-update" hidden={mode !== "update"}>
        <UpdateProofWizard {proofs} {connected} />
    </div>
</PageShell>
