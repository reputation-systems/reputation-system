import {
    OutputBuilder,
    SAFE_MIN_BOX_VALUE,
    RECOMMENDED_MIN_FEE_VALUE,
    TransactionBuilder,
    type Box,
    type Amount,
    ErgoAddress
} from '@fleet-sdk/core';
import { ergo_tree_address } from './envs';
import { hexToBytes, objectToBytes, type ObjectInput } from './utils';
import { buildRegisters, encodeContent, encodeObject, type ContentOptions, type ObjectMode } from './registers';
import { type RPBox } from '$lib/ReputationProof';

declare const ergo: any;

/**
 * Configuration for a single output box in the update_boxes transaction.
 * 
 * @example
 * // Simple update: change content of a single box
 * const config: OutputConfig = {
 *     token_amount: 100,
 *     content: { message: "Updated content" }
 * };
 * 
 * @example
 * // Split: divide tokens between two boxes
 * const configs: OutputConfig[] = [
 *     { token_amount: 60, content: "Box 1" },
 *     { token_amount: 40, content: "Box 2", receive_non_reputation_tokens: true }
 * ];
 */
export interface OutputConfig {
    /** 
     * Amount of reputation tokens for this output box.
     * Can be 0 to create a box without reputation tokens (e.g., for sacrificed assets only).
     */
    token_amount: number;

    /** Id of the opinion type: the digest of its formal (default: from first input box) */
    type_id?: string;

    /** Object pointer (default: from first input box) */
    /** The object (R5): a Uint8Array or `{ hex }`. Default: the object of the first input box. */
    object_pointer?: ObjectInput;
    /** The mode of R5 for a new `object_pointer`: `raw`, `digest` or `auto` (default). */
    object_mode?: ObjectMode;

    /** Polarization: true = positive, false = negative (default: from first input) */
    polarization?: boolean;

    /** Content (default: null/empty). It goes in R9, or its digest goes in R9 in mode id. */
    content?: object | string | null;

    /** Mode of R9 for this box: `inline`, `id` or `auto` (default: `auto`). */
    content_mode?: ContentOptions['content_mode'];

    /** Lock the box (default: false). Note: locked boxes cannot be updated later. */
    is_locked?: boolean;

    /** Extra ERG to add on top of SAFE_MIN_BOX_VALUE for this specific output */
    extra_erg?: bigint;

    /** 
     * If true, this output will receive all non-reputation tokens from inputs.
     * Only one output should have this set to true. If none specified, first output receives them.
     */
    receive_non_reputation_tokens?: boolean;
}

/**
 * Internal function that builds the update_boxes transaction.
 * Returns the built TransactionBuilder for chaining or execution.
 */
async function _build_update_boxes(
    explorerUri: string,
    input_boxes: RPBox[],
    output_configs: OutputConfig[],
    sacrificed_erg: bigint = 0n,
    sacrificed_tokens: { tokenId: string; amount: bigint }[] = [],
    content_store?: ContentOptions['content_store']
): Promise<TransactionBuilder> {

    // === VALIDATIONS ===

    // Must have at least one input (no minting)
    if (input_boxes.length === 0) {
        throw new Error("At least one input box is required. Use create_proof for minting.");
    }

    // Must have at least one output
    if (output_configs.length === 0) {
        throw new Error("At least one output config is required. Cannot delete all boxes.");
    }

    // All input boxes must have the same token_id
    const reputationTokenId = input_boxes[0].token_id;
    for (const box of input_boxes) {
        if (box.token_id !== reputationTokenId) {
            throw new Error(`Token ID mismatch: expected ${reputationTokenId}, got ${box.token_id}. All boxes must belong to the same reputation proof.`);
        }
    }

    // No input box can be locked
    for (const box of input_boxes) {
        if (box.is_locked) {
            throw new Error(`Cannot update locked box ${box.box_id}. Locked boxes are immutable.`);
        }
    }

    // Validate token_amount in each output config
    for (let i = 0; i < output_configs.length; i++) {
        const config = output_configs[i];
        if (config.token_amount < 0) {
            throw new Error(`Invalid token_amount in output ${i}: ${config.token_amount}. Must be >= 0.`);
        }
    }

    // Validate only one output has receive_non_reputation_tokens flag
    const receiversCount = output_configs.filter(c => c.receive_non_reputation_tokens === true).length;
    if (receiversCount > 1) {
        throw new Error(`Only one output can have receive_non_reputation_tokens set to true. Found ${receiversCount}.`);
    }

    // Calculate total available reputation tokens
    const totalAvailableReputation = input_boxes.reduce((sum, box) => {
        return sum + box.box.assets.reduce((boxSum, asset) => {
            return asset.tokenId === reputationTokenId ? boxSum + BigInt(asset.amount) : boxSum;
        }, 0n);
    }, 0n);

    // Calculate total requested reputation tokens
    const totalRequestedReputation = output_configs.reduce((sum, config) => {
        return sum + BigInt(config.token_amount);
    }, 0n);

    // Tokens must match exactly
    if (totalRequestedReputation !== totalAvailableReputation) {
        throw new Error(`Token amount mismatch: available ${totalAvailableReputation}, requested ${totalRequestedReputation}. Amounts must match exactly.`);
    }

    console.log("Updating boxes with parameters:", {
        input_boxes: input_boxes.map(b => b.box_id),
        output_configs,
        sacrificed_erg,
        sacrificed_tokens,
        explorerUri
    });

    // === SETUP ===

    const creatorAddressString = await ergo.get_change_address();
    if (!creatorAddressString) {
        throw new Error("Could not get the creator's address from the wallet.");
    }
    const creatorP2PKAddress = ErgoAddress.fromBase58(creatorAddressString);

    // Get proposition bytes for R7
    const propositionBytes = hexToBytes(creatorP2PKAddress.ergoTree);
    if (!propositionBytes) {
        throw new Error(`Could not get proposition bytes from address ${creatorAddressString}.`);
    }

    // === BUILD INPUTS ===

    const utxos = await ergo.get_utxos();
    const inputs: Box<Amount>[] = [...input_boxes.map(b => b.box), ...utxos];

    // Collect all non-reputation tokens from inputs
    const allNonReputationTokens = new Map<string, bigint>();
    for (const box of input_boxes) {
        for (const asset of box.box.assets) {
            if (asset.tokenId !== reputationTokenId) {
                const current = allNonReputationTokens.get(asset.tokenId) || 0n;
                allNonReputationTokens.set(asset.tokenId, current + BigInt(asset.amount));
            }
        }
    }

    // Add sacrificed tokens to the pool
    for (const token of sacrificed_tokens) {
        const current = allNonReputationTokens.get(token.tokenId) || 0n;
        allNonReputationTokens.set(token.tokenId, current + token.amount);
    }

    // Determine which output receives non-reputation tokens
    let nonRepTokenReceiverIndex = output_configs.findIndex(c => c.receive_non_reputation_tokens === true);
    if (nonRepTokenReceiverIndex === -1) {
        // Default to first output
        nonRepTokenReceiverIndex = 0;
    }

    // === BUILD OUTPUTS ===

    const outputs: OutputBuilder[] = [];
    const firstInput = input_boxes[0];

    for (let i = 0; i < output_configs.length; i++) {
        const config = output_configs[i];

        // Calculate box value: SAFE_MIN_BOX_VALUE + extra_erg + (sacrificed_erg only for first output)
        let boxValue = BigInt(SAFE_MIN_BOX_VALUE) + (config.extra_erg || 0n);
        if (i === 0) {
            boxValue += sacrificed_erg;
        }

        const output = new OutputBuilder(boxValue, ergo_tree_address);

        // Add reputation tokens (only if amount > 0)
        if (config.token_amount > 0) {
            output.addTokens({ tokenId: reputationTokenId, amount: BigInt(config.token_amount).toString() });
        }

        // Add non-reputation tokens to the designated receiver output
        if (i === nonRepTokenReceiverIndex && allNonReputationTokens.size > 0) {
            for (const [tokenId, amount] of allNonReputationTokens) {
                output.addTokens({ tokenId, amount: amount.toString() });
            }
        }

        // Resolve register values (use config or fallback to first input)
        const typeId = config.type_id ?? firstInput.type.id;
        // Without a new object, the output keeps the R5 and the mode of the first input.
        const object = config.object_pointer
            ? encodeObject(objectToBytes(config.object_pointer), config.object_mode)
            : { digest: firstInput.object_mode === "digest", r5: objectToBytes({ hex: firstInput.object_pointer }) };
        const polarization = config.polarization ?? firstInput.polarization;
        const isLocked = config.is_locked ?? false;

        // Content: R9 holds it, or holds its digest in mode id
        const encoded = await encodeContent(config.content, {
            content_mode: config.content_mode,
            content_store,
        });

        // Set registers
        const registers = buildRegisters({
            type_id: typeId,
            object,
            locked: isLocked,
            owner: propositionBytes,
            positive: polarization,
            content: encoded,
        });
        output.setAdditionalRegisters(registers);

        outputs.push(output);
    }

    console.log("Inputs:", inputs.length, "Outputs:", outputs.length);

    // Build the transaction
    const builder = new TransactionBuilder(await ergo.get_current_height())
        .from(inputs)
        .to(outputs)
        .sendChangeTo(creatorP2PKAddress)
        .payFee(RECOMMENDED_MIN_FEE_VALUE)
        .build();

    return builder;
}

/**
 * Generic function to update multiple reputation boxes in a single transaction.
 * Supports merge (N→1), split (1→N), update (1→1), and complex redistributions.
 * 
 * ## Use Cases:
 * 
 * ### 1. Simple Update (1→1)
 * Update content, polarization, or lock state of a single box.
 * ```typescript
 * await update_boxes(
 *     explorer_uri,
 *     [myBox],
 *     [{ token_amount: 100, content: "New content", is_locked: true }]
 * );
 * ```
 * 
 * ### 2. Merge (N→1)
 * Combine multiple boxes into one.
 * ```typescript
 * await update_boxes(
 *     explorer_uri,
 *     [box1, box2, box3],
 *     [{ token_amount: 300 }] // Sum of all input tokens
 * );
 * ```
 * 
 * ### 3. Split (1→N)
 * Divide a box into multiple boxes.
 * ```typescript
 * await update_boxes(
 *     explorer_uri,
 *     [bigBox],
 *     [
 *         { token_amount: 50, content: "Part 1" },
 *         { token_amount: 50, content: "Part 2" }
 *     ]
 * );
 * ```
 * 
 * ### 4. Redistribution (N→M)
 * Complex redistribution of tokens across boxes.
 * ```typescript
 * await update_boxes(
 *     explorer_uri,
 *     [box1, box2],
 *     [
 *         { token_amount: 30, object_pointer: { hex: "aa01" } },
 *         { token_amount: 70, object_pointer: { hex: "bb02" } }
 *     ]
 * );
 * ```
 * 
 * @param explorerUri Explorer URI (kept for compatibility; the contract needs no data input)
 * @param input_boxes Array of RPBox to consume (must have same token_id, none locked)
 * @param output_configs Array of OutputConfig defining the output boxes
 * @param sacrificed_erg Optional extra ERG to add to the first output box
 * @param sacrificed_tokens Optional extra tokens to add (distributed based on receive_non_reputation_tokens flag)
 * @param content_store Where the content goes for the boxes in mode id
 * @returns Transaction ID if successful
 * @throws Error if validation fails or transaction cannot be built/submitted
 */
export async function update_boxes(
    explorerUri: string,
    input_boxes: RPBox[],
    output_configs: OutputConfig[],
    sacrificed_erg: bigint = 0n,
    sacrificed_tokens: { tokenId: string; amount: bigint }[] = [],
    content_store?: ContentOptions['content_store']
): Promise<string> {
    const builder = await _build_update_boxes(
        explorerUri,
        input_boxes,
        output_configs,
        sacrificed_erg,
        sacrificed_tokens,
        content_store
    );

    const unsignedTransaction = builder.toEIP12Object();
    const signedTransaction = await ergo.sign_tx(unsignedTransaction);
    const transactionId = await ergo.submit_tx(signedTransaction);

    console.log("Transaction ID -> ", transactionId);
    return transactionId;
}

/**
 * Updates multiple reputation boxes and returns the TransactionBuilder for chaining.
 * Use this when you need to chain multiple transactions together.
 * 
 * @param explorerUri Explorer URI (kept for compatibility; the contract needs no data input).
 * @param input_boxes Array of RPBox to consume (must have same token_id, none locked).
 * @param output_configs Array of OutputConfig defining the output boxes.
 * @param sacrificed_erg Optional extra ERG to add to the first output box.
 * @param sacrificed_tokens Optional extra tokens to add.
 * @returns The TransactionBuilder after .build() for chaining.
 */
export async function update_boxes_chained(
    explorerUri: string,
    input_boxes: RPBox[],
    output_configs: OutputConfig[],
    sacrificed_erg: bigint = 0n,
    sacrificed_tokens: { tokenId: string; amount: bigint }[] = [],
    content_store?: ContentOptions['content_store']
): Promise<TransactionBuilder> {
    return _build_update_boxes(
        explorerUri,
        input_boxes,
        output_configs,
        sacrificed_erg,
        sacrificed_tokens,
        content_store
    );
}
