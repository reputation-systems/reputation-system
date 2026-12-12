<script lang="ts">
  // Shared form to create a new opinion from a proof (spends one of its boxes).
  // UpdateProofModal and PointOneTo* are thin wrappers around it.
  import type { RPBox, ReputationProof } from "$lib/ReputationProof";
  import { create_opinion } from "$lib/create_opinion";
  import { objectFromText } from "$lib/utils";
  import { explorer_uri, proofs } from "$lib/store";
  import { web_explorer_uri_tx } from "$lib/common/store";
  import {
    TypeChip,
    DigestText,
    Callout,
    LockBadge,
  } from "$lib/components/ui/descriptor";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Input } from "$lib/components/ui/input/index.js";
  import ThumbsUp from "lucide-svelte/icons/thumbs-up";
  import ThumbsDown from "lucide-svelte/icons/thumbs-down";
  import Loader from "lucide-svelte/icons/loader-circle";
  import ModalShell from "./ModalShell.svelte";
  import JsonInput from "./JsonInput.svelte";

  export let showModal: boolean;
  export let proof: ReputationProof;
  export let title = "New opinion";
  /** The object to point to. */
  export let object_to_assign: string = "";
  /** The object comes from a connection and cannot be edited. */
  export let objectFixed = false;
  /** Called when the modal closes, with the submitted tx id (or null). */
  export let onClosed: ((txId: string | null) => void) | undefined = undefined;

  // --- State ---
  let input_proof_box: RPBox | null = null;
  let token_amount: number = 0;
  let negative = false;
  let is_locked = false;
  let data: object = {};
  let dataInvalid = false;
  let typeId: string = proof.types[0]?.id ?? "";
  let sending = false;
  let error = "";
  let submitted_tx_id: string | null = null;

  $: chosenType = proof.types.find((t) => t.id === typeId) ?? proof.types[0];
  $: pointedProof =
    /^[0-9a-f]{64}$/i.test(object_to_assign) ? $proofs.get(object_to_assign) : undefined;
  $: amountOk =
    input_proof_box !== null &&
    Number.isInteger(token_amount) &&
    token_amount > 0 &&
    token_amount <= input_proof_box.token_amount;
  $: whyDisabled = !input_proof_box
    ? "Choose the box to spend from."
    : !object_to_assign
      ? "Enter the object."
      : !amountOk
        ? "Enter a whole amount between 1 and the maximum."
        : dataInvalid
          ? "Fix the content JSON."
          : "";

  function handleInputBoxChange() {
    token_amount = 0;
  }

  function onClose() {
    onClosed?.(submitted_tx_id);
  }

  async function submit() {
    if (whyDisabled || sending || !input_proof_box) return;
    sending = true;
    error = "";
    try {
      const txId = await create_opinion(
        $explorer_uri,
        token_amount,
        typeId,
        objectFromText(object_to_assign, !!chosenType?.isRepProof),
        !negative, // polarization
        data,
        is_locked,
        input_proof_box,
      );
      if (txId) {
        submitted_tx_id = txId;
      } else {
        error = "The transaction was not submitted. Check your wallet and try again.";
      }
    } catch (e) {
      error = "The transaction failed. Check your wallet and try again.";
      console.error(e);
    } finally {
      sending = false;
    }
  }

  const segBase =
    "flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-sm font-medium";
</script>

<ModalShell bind:showModal {title} maxWidth="max-w-2xl" on:close={onClose}>
  <div slot="subtitle" class="flex flex-col gap-1">
    {#if proof.types.length === 1}
      <TypeChip type={proof.types[0]} compact />
    {/if}
    <DigestText value={proof.token_id} label="From proof" head={10} tail={6} />
  </div>

  {#if submitted_tx_id}
    <Callout tone="success" title="Transaction submitted">
      <p class="text-sm">It appears in the graph once it is confirmed.</p>
      <p class="mt-1 text-sm">
        <DigestText value={submitted_tx_id} label="Tx id" head={10} tail={6} />
        <a
          class="ml-1 underline underline-offset-2 text-amber-text"
          target="_blank"
          rel="noopener noreferrer"
          href="{$web_explorer_uri_tx}{submitted_tx_id}">View on explorer</a
        >
      </p>
    </Callout>
  {:else}
    <form id="opinion-form" class="space-y-4" on:submit|preventDefault={submit}>
      {#if proof.types.length > 1}
        <fieldset class="space-y-1.5">
          <legend class="field-label">Type of the new opinion</legend>
          <div class="space-y-1.5" role="radiogroup" aria-label="Type of the new opinion">
            {#each proof.types as t (t.id)}
              <label
                class="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border px-3 py-2 {typeId ===
                t.id
                  ? 'border-primary bg-primary/10'
                  : 'border-border'}"
              >
                <input type="radio" class="accent-[hsl(var(--primary))]" bind:group={typeId} value={t.id} />
                <TypeChip type={t} compact />
              </label>
            {/each}
          </div>
        </fieldset>
      {/if}

      <div class="space-y-1.5">
        <label for="proof-box-select" class="field-label">Spend from box</label>
        <select
          id="proof-box-select"
          class="flex h-11 w-full rounded-md border border-input bg-background px-3 text-base sm:h-10 sm:text-sm"
          bind:value={input_proof_box}
          on:change={handleInputBoxChange}
        >
          <option disabled selected value={null}>Choose a box</option>
          {#each proof.current_boxes as option (option.box_id)}
            <option value={option}>
              {option.token_amount} supply, box {option.box_id.slice(0, 8)}…
            </option>
          {/each}
        </select>
        <p class="help-text">The new opinion takes its supply from this box.</p>
      </div>

      <div class="space-y-1.5">
        <label for="object-pointer-input" class="field-label">Object</label>
        {#if objectFixed}
          <div class="nested-block break-all text-sm" id="object-pointer-input">
            {object_to_assign}
          </div>
        {:else}
          <Input
            id="object-pointer-input"
            bind:value={object_to_assign}
            placeholder="URL, hash, text or a proof id"
            spellcheck={false}
            autocomplete="off"
            aria-describedby="object-help"
          />
        {/if}
        <p id="object-help" class="help-text">
          What the opinion is about. Paste a proof id to point to another proof.
        </p>
        {#if pointedProof}
          <span class="badge border-pointer/30 bg-pointer-bg text-pointer-text"
            >Proof pointer: {pointedProof.types[0]?.name ?? "proof"}</span
          >
        {/if}
      </div>

      {#if input_proof_box}
        <div class="space-y-1.5">
          <label for="reputationToken" class="field-label">Amount</label>
          <div class="flex gap-2">
            <input
              type="number"
              id="reputationToken"
              min="1"
              step="1"
              max={input_proof_box.token_amount}
              inputmode="numeric"
              class="flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:h-10 sm:text-sm"
              bind:value={token_amount}
              aria-describedby="amount-help"
            />
            <Button
              type="button"
              variant="outline"
              class="h-11 shrink-0 sm:h-10"
              on:click={() => (token_amount = input_proof_box?.token_amount ?? 0)}>Use all</Button
            >
          </div>
          <p id="amount-help" class="help-text">
            Supply to assign. Maximum in this box: {input_proof_box.token_amount}.
          </p>
        </div>

        <fieldset class="space-y-1.5">
          <legend class="field-label">Polarity</legend>
          <div class="flex gap-2" role="radiogroup" aria-label="Polarity">
            <button
              type="button"
              role="radio"
              aria-checked={!negative}
              class="{segBase} {!negative
                ? 'border-positive bg-positive-bg text-positive-text'
                : 'border-border text-muted-foreground'}"
              on:click={() => (negative = false)}
            >
              <ThumbsUp class="h-4 w-4" aria-hidden="true" /> Positive
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={negative}
              class="{segBase} {negative
                ? 'border-negative bg-negative-bg text-negative-text'
                : 'border-border text-muted-foreground'}"
              on:click={() => (negative = true)}
            >
              <ThumbsDown class="h-4 w-4" aria-hidden="true" /> Negative
            </button>
          </div>
          <p class="help-text">Positive supports the object, negative opposes it.</p>
        </fieldset>

        <div class="space-y-2">
          <div class="flex items-center justify-between gap-3">
            <label for="lock-switch" class="field-label flex items-center gap-2">
              Lock this opinion <LockBadge locked={is_locked} showText={false} />
            </label>
            <button
              id="lock-switch"
              type="button"
              role="switch"
              aria-checked={is_locked}
              class="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border border-border before:absolute before:-inset-2 {is_locked
                ? 'bg-primary'
                : 'bg-muted'}"
              on:click={() => (is_locked = !is_locked)}
            >
              <span
                class="inline-block h-5 w-5 rounded-full bg-background shadow transition-transform {is_locked
                  ? 'translate-x-6'
                  : 'translate-x-1'}"
              ></span>
            </button>
          </div>
          {#if is_locked}
            <Callout tone="warning" title="This is permanent">
              A locked opinion can never be unlocked. You cannot change its mode or flip its
              polarity. Check everything before you sign.
            </Callout>
          {:else}
            <p class="help-text">Unlocked: you can still change it later.</p>
          {/if}
        </div>

        <div class="space-y-1.5">
          <label for="opinion-content" class="field-label">Content (JSON, optional)</label>
          <JsonInput
            id="opinion-content"
            bind:value={data}
            bind:invalid={dataInvalid}
            describedby="content-help"
          />
          <p id="content-help" class="help-text">
            Stored on-chain with the opinion. The formal of the type may define its shape.
          </p>
        </div>
      {/if}

      {#if error}
        <Callout tone="danger" title="Could not create the opinion">{error}</Callout>
      {/if}
    </form>
  {/if}

  <svelte:fragment slot="footer">
    {#if submitted_tx_id}
      <Button type="button" on:click={() => (showModal = false)}>Close</Button>
    {:else}
      {#if whyDisabled}
        <p id="why-disabled" class="help-text sm:mr-auto sm:self-center">{whyDisabled}</p>
      {/if}
      <Button type="button" variant="outline" on:click={() => (showModal = false)}>Cancel</Button>
      <Button
        type="submit"
        form="opinion-form"
        disabled={!!whyDisabled || sending}
        aria-describedby={whyDisabled ? "why-disabled" : undefined}
      >
        {#if sending}<Loader class="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />Signing…{:else}Sign and create opinion{/if}
      </Button>
    {/if}
  </svelte:fragment>
</ModalShell>
