<script lang="ts">
    import { writable } from "svelte/store";
    import {
        SvelteFlow,
        Background,
        Controls,
        MiniMap,
        type Node,
        type Edge,
    } from "@xyflow/svelte";
    import { type ReputationProof, compute } from "$lib/ReputationProof";
    import ReputationNode from "./graph/ReputationNode.svelte";
    import { mode } from "mode-watcher";
    import { Button } from "$lib/components/ui/button";
    import { Input } from "$lib/components/ui/input";
    import { PageShell, PageHeader, EmptyState } from "$lib/components/ui/descriptor";

    export let proofs: Map<string, ReputationProof>;
    export let computeDeepLevel: number;

    const nodeTypes = { reputation: ReputationNode };
    const nodes = writable<Node[]>([]);
    const edges = writable<Edge[]>([]);

    let objectToCalculate: string = "";
    let finalScore: number | null = null;
    let isLoading = false;

    function calculateAndBuildGraph() {
        isLoading = true;
        finalScore = null;
        const newNodes: Node[] = [];
        const newEdges: Edge[] = [];
        const visitedProofs = new Set<string>();
        let layoutY = 0;
        let layoutX = 0;

        function buildGraphRecursive(
            proof: ReputationProof,
            deepLevel: number,
            parentX = 0,
        ) {
            if (!proof || deepLevel < 0 || visitedProofs.has(proof.token_id))
                return;
            visitedProofs.add(proof.token_id);

            newNodes.push({
                id: proof.token_id,
                type: "reputation",
                position: { x: parentX + layoutX, y: layoutY },
                data: {
                    label: proof.types.map((t) => t.name).join(", "),
                    tokenId: proof.token_id,
                },
            });

            if (proof.types.some((t) => t.isRepProof)) {
                let childCount = 0;
                for (const box of proof.current_boxes) {
                    //
                    // CORRECTO: Usa get(store) para acceder al valor
                    const targetProof = proofs.get(box.object_pointer);
                    if (targetProof) {
                        const proportion =
                            box.token_amount / proof.total_amount; //
                        newEdges.push({
                            id: `e-${proof.token_id}-${box.object_pointer}`,
                            source: proof.token_id,
                            target: box.object_pointer,
                            label: `${(proportion * 100).toFixed(1)}% ${box.polarization ? "(+)" : "(-)"}`, //
                            animated: true,
                            style: `stroke: ${!box.polarization ? "hsl(var(--edge-neg))" : "hsl(var(--edge-pos))"}; stroke-width: ${1 + proportion * 8};`,
                        });
                        layoutY += 200;
                        buildGraphRecursive(
                            targetProof,
                            deepLevel - 1,
                            parentX + childCount * 250 - 125,
                        );
                        layoutY -= 200;
                        childCount++;
                    }
                }
            }
            layoutX += 250;
        }

        newNodes.push({
            id: "target-object",
            type: "output",
            position: { x: 0, y: -150 },
            data: { label: `Object: ${objectToCalculate.substring(0, 20)}${objectToCalculate.length > 20 ? "…" : ""}` },
        });

        let totalScore = 0;
        // CORRECTO: Usa get(store) para iterar sobre los valores
        for (const proof of proofs.values()) {
            const score = compute(proof, objectToCalculate); //
            if (score !== 0) {
                totalScore += score;
                newEdges.push({
                    id: `e-${proof.token_id}-target`,
                    source: proof.token_id,
                    target: "target-object",
                    label: `Adds ${score.toFixed(3)}`,
                    style: `stroke: ${score < 0 ? "hsl(var(--edge-neg))" : "hsl(var(--edge-pos))"};`,
                });
                // CORRECTO: Usa get() para pasar el valor
                buildGraphRecursive(proof, computeDeepLevel);
                layoutY = 0;
            }
        }

        nodes.set(newNodes);
        edges.set(newEdges);
        finalScore = totalScore;
        isLoading = false;
    }
</script>

<PageShell width="wide">
    <PageHeader
        title="Reputation of an object"
        subtitle="Add up the opinions of the known types about an object and draw where they come from."
    />
    <form class="space-y-2" on:submit|preventDefault={calculateAndBuildGraph}>
        <label class="field-label" for="calc-object">Object</label>
        <div class="flex flex-col gap-2 sm:flex-row">
            <Input
                id="calc-object"
                class="flex-1"
                bind:value={objectToCalculate}
                placeholder="Text, URL, hash or proof id"
                aria-describedby="calc-help"
                spellcheck={false}
                autocomplete="off"
            />
            <Button type="submit" disabled={isLoading || !objectToCalculate}>
                {isLoading ? "Calculating..." : "Calculate and draw"}
            </Button>
        </div>
        <p id="calc-help" class="help-text">
            Paste an object id, URL, hash or the id of another proof.
            {#if !objectToCalculate}<span class="block">Enter an object to enable the button.</span>{/if}
        </p>
    </form>

    <div aria-live="polite">
        {#if finalScore !== null}
            <div class="card-surface flex flex-wrap items-baseline gap-x-3">
                <span class="section-title">Total score</span>
                <span
                    class="text-2xl font-semibold tabular-nums {finalScore > 0
                        ? 'text-positive-text'
                        : finalScore < 0
                          ? 'text-negative-text'
                          : 'text-muted-foreground'}"
                >
                    {finalScore > 0 ? "+" : ""}{finalScore.toFixed(4)}
                </span>
                <span class="text-sm text-muted-foreground">
                    {finalScore > 0 ? "Supported" : finalScore < 0 ? "Opposed" : "No net opinion"}
                </span>
            </div>
        {/if}
    </div>

    {#if finalScore === null}
        <EmptyState
            title="Nothing calculated yet"
            description="Enter an object above. The graph shows the proofs that give an opinion about it and the weight of each one."
        />
    {/if}
    <div
        class="graph-wrapper h-[70dvh] min-h-80 w-full overflow-hidden rounded-[var(--radius)] border"
        class:hidden={finalScore === null}
    >
        <SvelteFlow {nodes} {edges} {nodeTypes} fitView colorMode={$mode === "dark" ? "dark" : "light"}>
            <Background />
            <Controls />
            <MiniMap />
        </SvelteFlow>
    </div>
</PageShell>

<style>
    .graph-wrapper {
        background: hsl(var(--graph-bg));
    }
</style>
