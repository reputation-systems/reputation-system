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
import { hexToBytes } from './utils';
import { PROOF_DESCRIPTION_TYPE_ID } from './descriptors';
import { buildRegisters, encodeContent, encodeObject, type ContentOptions } from './registers';
import { type Signer, type SignerResult, NautilusSigner } from './signer';

/**
 * Internal function that builds the create_proof transaction.
 * Returns the built TransactionBuilder for chaining or execution.
 * Reads wallet address / UTXOs / height through the supplied `signer`.
 */
async function _build_create_proof(
    signer: Signer,
    total_supply: number,
    type_id: string = PROOF_DESCRIPTION_TYPE_ID,
    content: object | string | null = null,
    sacrified_erg: bigint = 0n,
    sacrified_tokens: { tokenId: string; amount: bigint }[] = [],
    options: ContentOptions = {}
): Promise<TransactionBuilder> {

    console.log("Creating proof with parameters:", {
        total_supply,
        type_id,
        content,
        sacrified_erg,
        sacrified_tokens
    });

    console.log("Ergo Tree Address:", ergo_tree_address);

    const creatorAddressString = await signer.getChangeAddress();
    if (!creatorAddressString) {
        throw new Error("Could not get the creator's address from the wallet.");
    }
    const creatorP2PKAddress = ErgoAddress.fromBase58(creatorAddressString);

    // Inputs for the transaction (wallet UTXOs)
    const utxos = await signer.getUtxos();
    const inputs: Box<Amount>[] = [...utxos];

    // The token ID will be the box ID of the first input (this is how Ergo minting works)
    // R5 will point to this same ID, making it a "SELF" box
    const firstInputBoxId = inputs[0].boxId;

    // Build the reserve box output (SAFE_MIN_BOX_VALUE + sacrified_erg)
    const boxValue = BigInt(SAFE_MIN_BOX_VALUE) + sacrified_erg;
    const reserve_box_output = new OutputBuilder(boxValue, ergo_tree_address);

    // Mint the reputation token with total_supply
    reserve_box_output.mintToken({
        amount: BigInt(total_supply).toString(),
        name: "Reputation Proof Token"
    });

    // Add sacrified tokens to the box
    for (const token of sacrified_tokens) {
        reserve_box_output.addTokens({ tokenId: token.tokenId, amount: token.amount.toString() });
    }

    // Get proposition bytes for R7
    const propositionBytes = hexToBytes(creatorP2PKAddress.ergoTree);
    if (!propositionBytes) {
        throw new Error(`Could not get proposition bytes from address ${creatorAddressString}.`);
    }

    // R9: the description of the proof (the content of the opinion of the proof about itself), or its digest in mode id.
    const encoded = await encodeContent(content, options);

    // Registers:
    // R4 = type_id: the digest of the formal of the type. By default it is PROOF_DESCRIPTION_TYPE_ID:
    //      the reserve box holds the opinion of the proof about itself, which describes the proof.
    // R5 = firstInputBoxId, the id of the proof token: this makes the box a reserve box
    // R6 = (false, (false, content_digest)): not locked, R5 raw, and the mode of R9
    // R7 = creator's proposition bytes
    // R8 = true (positive)
    // R9 = content, or its digest
    const new_registers = buildRegisters({
        type_id,
        object: encodeObject(hexToBytes(firstInputBoxId) ?? new Uint8Array(), "raw"),
        locked: false,
        owner: propositionBytes,
        positive: true,
        content: encoded,
    });
    reserve_box_output.setAdditionalRegisters(new_registers);

    const outputs: OutputBuilder[] = [reserve_box_output];

    console.log("Inputs:", inputs);
    console.log("Outputs:", outputs);

    // Build the transaction
    const builder = new TransactionBuilder(await signer.getCurrentHeight())
        .from(inputs)
        .to(outputs)
        .sendChangeTo(creatorP2PKAddress)
        .payFee(RECOMMENDED_MIN_FEE_VALUE)
        .build();

    return builder;
}

/**
 * Creates a new reputation proof by minting a new reputation token.
 * This creates the reserve box: R5 is the id of its own proof token (the minted token).
 * 
 * @param explorerUri The URI of the Ergo explorer to fetch box data.
 * @param total_supply The total amount of reputation tokens to mint.
 * @param type_id The id of the type of the reserve box: the digest of its formal. Default: `PROOF_DESCRIPTION_TYPE_ID`.
 * @param content Optional description of the proof (text, JSON object, or null).
 * @param sacrified_erg Optional extra ERG to add to the reserve box (sacrificed).
 * @param sacrified_tokens Optional extra tokens to add to the reserve box (sacrificed).
 * @param signer The signer of the transaction.
 * @param options How the content goes in the box: `content_mode` and `content_store`.
 * @returns The transaction ID if successful, otherwise null.
 */
export async function create_proof(
    explorerUri: string,
    total_supply: number,
    type_id: string = PROOF_DESCRIPTION_TYPE_ID,
    content: object | string | null = null,
    sacrified_erg: bigint = 0n,
    sacrified_tokens: { tokenId: string; amount: bigint }[] = [],
    signer: Signer = new NautilusSigner(),
    options: ContentOptions = {}
): Promise<string | null> {
    try {
        const builder = await _build_create_proof(
            signer,
            total_supply,
            type_id,
            content,
            sacrified_erg,
            sacrified_tokens,
            options
        );

        const result = await signer.finalize(builder);
        if (result.kind === 'submitted') {
            console.log("Transaction ID -> ", result.txId);
            return result.txId;
        }
        return null;

    } catch (e: any) {
        console.error("Error building or submitting transaction:", e);
        if (typeof alert !== 'undefined') alert(`Transaction failed: ${e.message}`);
        return null;
    }
}

/**
 * Signer-aware variant of {@link create_proof} for non-browser callers.
 * Takes an explicit {@link Signer} and returns the full {@link SignerResult}.
 * Throws on failure instead of using a browser `alert`.
 */
export async function create_proof_with_signer(
    signer: Signer,
    explorerUri: string,
    total_supply: number,
    type_id: string = PROOF_DESCRIPTION_TYPE_ID,
    content: object | string | null = null,
    sacrified_erg: bigint = 0n,
    sacrified_tokens: { tokenId: string; amount: bigint }[] = [],
    options: ContentOptions = {}
): Promise<SignerResult> {
    const builder = await _build_create_proof(
        signer,
        total_supply,
        type_id,
        content,
        sacrified_erg,
        sacrified_tokens,
        options
    );
    return signer.finalize(builder);
}

/**
 * Creates a new reputation proof and returns the TransactionBuilder for chaining.
 * Use this when you need to chain multiple transactions together.
 * 
 * @param total_supply The total amount of reputation tokens to mint.
 * @param type_id The id of the type of the reserve box: the digest of its formal. Default: `PROOF_DESCRIPTION_TYPE_ID`.
 * @param content Optional description of the proof (text, JSON object, or null).
 * @param sacrified_erg Optional extra ERG to add to the reserve box (sacrificed).
 * @param sacrified_tokens Optional extra tokens to add to the reserve box (sacrificed).
 * @returns The TransactionBuilder after .build() for chaining.
 */
export async function create_proof_chained(
    total_supply: number,
    type_id: string = PROOF_DESCRIPTION_TYPE_ID,
    content: object | string | null = null,
    sacrified_erg: bigint = 0n,
    sacrified_tokens: { tokenId: string; amount: bigint }[] = [],
    signer: Signer = new NautilusSigner(),
    options: ContentOptions = {}
): Promise<TransactionBuilder> {
    return _build_create_proof(
        signer,
        total_supply,
        type_id,
        content,
        sacrified_erg,
        sacrified_tokens,
        options
    );
}
