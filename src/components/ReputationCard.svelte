<script lang="ts">
	// One opinion (a box of a reputation proof). Shared by the proof modal,
	// the object modal and the explorer.
	// Props:
	//   box, totalAmount     the opinion and the supply of its proof.
	//   variant              "outgoing" (this proof's opinion about an object) or
	//                        "incoming" (an opinion from `source` about the viewed item).
	//   source               the proof that issued the box (incoming only).
	//   proofs               known proofs, to recognise proof pointers.
	//   openable             the title can be opened (object, proof or source).
	// Event: open (the user asked to open the title target).
	import { createEventDispatcher } from "svelte";
	import type { ReputationProof, RPBox } from "$lib/ReputationProof";
	import {
		TypeChip,
		PolarityBadge,
		LockBadge,
		PointerText,
		ContentView,
		DigestText,
	} from "$lib/components/ui/descriptor";

	export let box: RPBox;
	export let totalAmount: number;
	export let variant: "outgoing" | "incoming" = "outgoing";
	export let source: ReputationProof | null = null;
	export let proofs: Map<string, ReputationProof> | undefined = undefined;
	export let openable = false;

	const dispatch = createEventDispatcher<{ open: void }>();

	$: proportion = totalAmount > 0 ? (box.token_amount / totalAmount) * 100 : 0;
	$: positive = box.polarization;
	$: isPointer = box.type.isRepProof;
	$: target = isPointer && proofs ? proofs.get(box.object_pointer) : undefined;

	function typeNames(p: ReputationProof | undefined): string {
		if (!p) return "";
		return p.types.map((t) => t.name || t.tags?.[0] || "Type").join(", ");
	}

	// R9: an empty object counts as no content.
	$: hasResolved =
		box.content !== null &&
		box.content !== undefined &&
		!(typeof box.content === "object" && Object.keys(box.content).length === 0) &&
		!(typeof box.content === "string" && box.content.trim() === "");
	$: digestOnly = box.content_mode === "id" && !hasResolved;
</script>

<article
	class="min-w-0 rounded-[var(--radius)] border border-l-4 bg-card p-3 sm:p-4 {positive
		? 'border-l-positive'
		: 'border-l-negative'}"
>
	<header class="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
		<div class="min-w-0 flex-1 basis-56">
			<p class="section-title">
				{variant === "incoming" ? "Opinion from proof" : isPointer ? "Proof pointer" : "Object"}
			</p>
			<div class="mt-1 min-w-0 text-[0.9375rem] font-medium">
				{#if variant === "incoming" && source}
					{#if openable}
						<button
							type="button"
							class="max-w-full rounded-sm py-1 text-left underline-offset-2 hover:underline"
							title={`Open proof ${source.token_id}`}
							on:click={() => dispatch("open")}
						>
							<span class="mono-digest">{source.token_id.slice(0, 8)}…{source.token_id.slice(-6)}</span>
							<span class="ml-1 text-muted-foreground">{typeNames(source)}</span>
						</button>
					{:else}
						<span class="mono-digest" title={source.token_id}>{source.token_id.slice(0, 8)}…{source.token_id.slice(-6)}</span>
						<span class="ml-1 text-muted-foreground">{typeNames(source)}</span>
					{/if}
				{:else if isPointer}
					<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
						<PointerText
							value={box.object_pointer}
							{proofs}
							on:openProof={() => dispatch("open")}
						/>
						{#if target}<span class="text-sm font-normal text-muted-foreground">{typeNames(target)}</span>{/if}
					</div>
				{:else if openable}
					<button
						type="button"
						class="line-clamp-3 max-w-full rounded-sm py-1 text-left underline-offset-2 [overflow-wrap:anywhere] hover:underline"
						title={`View object ${box.object_pointer}`}
						on:click={() => dispatch("open")}
					>
						{box.object_pointer}
					</button>
				{:else}
					<p class="line-clamp-3 [overflow-wrap:anywhere]" title={box.object_pointer}>
						{box.object_pointer}
					</p>
				{/if}
			</div>
		</div>
		<div class="flex flex-wrap items-center gap-1.5">
			<PolarityBadge {positive} />
			<LockBadge locked={box.is_locked} />
		</div>
	</header>

	<div class="mt-2">
		<TypeChip type={box.type} compact />
	</div>

	<div class="mt-3">
		<div class="flex items-baseline justify-between gap-2 text-sm">
			<span class="text-muted-foreground">Weight</span>
			<span class="tabular-nums">
				{box.token_amount.toLocaleString()} of {totalAmount.toLocaleString()} tokens
				<span class="font-medium">({proportion.toFixed(2)}%)</span>
			</span>
		</div>
		<div
			class="mt-1 h-2 overflow-hidden rounded-full bg-muted"
			role="img"
			aria-label={`${proportion.toFixed(2)}% of the proof supply`}
		>
			<div
				class="h-full rounded-full {positive ? 'bg-positive' : 'bg-negative'}"
				style="width: {Math.min(100, Math.max(0, proportion))}%"
			/>
		</div>
	</div>

	<div class="nested-block mt-3 space-y-1 rounded-md bg-muted p-3">
		<p class="section-title">Content</p>
		{#if hasResolved}
			<ContentView content={box.content} mode="inline" />
			{#if box.content_mode === "id" && box.content_digest}
				<p class="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
					Digest on chain <DigestText value={box.content_digest} />
				</p>
			{/if}
		{:else if digestOnly}
			<ContentView
				content={box.content_digest ?? ""}
				mode="id"
				digest={box.content_digest ?? undefined}
			/>
		{:else}
			<ContentView content={null} mode="inline" />
		{/if}
	</div>

	<details class="group mt-3 text-sm">
		<summary
			class="flex min-h-11 cursor-pointer list-none items-center gap-1 text-muted-foreground hover:text-foreground sm:min-h-8 [&::-webkit-details-marker]:hidden"
		>
			<span class="transition-transform group-open:rotate-90" aria-hidden="true">›</span>
			Technical details
		</summary>
		<dl class="mt-1 grid grid-cols-1 gap-x-3 gap-y-1 sm:grid-cols-[7rem_1fr]">
			<dt class="text-muted-foreground">Box id</dt>
			<dd class="min-w-0"><DigestText value={box.box_id} /></dd>
			{#if variant === "incoming" && source}
				<dt class="text-muted-foreground">Issuer</dt>
				<dd class="min-w-0"><DigestText value={source.owner_ergotree} head={10} tail={6} /></dd>
			{/if}
			<dt class="text-muted-foreground">Content mode</dt>
			<dd>{box.content_mode === "id" ? "Digest only (R9 is a hash)" : "Inline (R9 is the content)"}</dd>
		</dl>
	</details>
</article>
