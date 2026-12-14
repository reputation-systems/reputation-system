import { OutputBuilder, SAFE_MIN_BOX_VALUE, RECOMMENDED_MIN_FEE_VALUE, TransactionBuilder, ErgoAddress } from '@fleet-sdk/core';
import { ergo_tree_address } from './envs.js';
import { hexToBytes, objectToBytes } from './utils.js';
import { buildRegisters, encodeContent, encodeObject } from './registers.js';
import {} from './ReputationProof.js';
import { NautilusSigner } from './signer.js';
/**
 * Internal function that builds the create_opinion transaction.
 * Returns the built TransactionBuilder for chaining or execution.
 * Reads wallet address / UTXOs / height through the supplied `signer`.
 */
async function _build_create_opinion(signer, explorerUri, token_amount, type_id, object_pointer, polarization, content, is_locked = false, main_box, options = {}) {
    console.log("Generating reputation proof with parameters:", {
        token_amount,
        type_id,
        object_pointer,
        polarization,
        content,
        is_locked,
        main_box,
        explorerUri
    });
    console.log("Ergo Tree Address:", ergo_tree_address);
    const creatorAddressString = await signer.getChangeAddress();
    if (!creatorAddressString) {
        throw new Error("Could not get the creator's address from the wallet.");
    }
    const creatorP2PKAddress = ErgoAddress.fromBase58(creatorAddressString);
    // Inputs for the transaction
    const utxos = await signer.getUtxos();
    const inputs = [main_box.box, ...utxos];
    const outputs = [];
    // MAIN BOX
    let opinion_box_output;
    let main_box_output = null;
    const reputationTokenId = main_box.token_id;
    let totalReputationAvailable = main_box.box.assets.reduce((sum, asset) => {
        if (asset.tokenId === reputationTokenId) {
            return sum + BigInt(asset.amount);
        }
        else {
            return 0n;
        }
    }, 0n) - BigInt(token_amount);
    main_box_output = new OutputBuilder(main_box.box.value, ergo_tree_address)
        .addTokens([{ tokenId: reputationTokenId, amount: totalReputationAvailable.toString() }, ...main_box.box.assets.filter(a => a.tokenId !== reputationTokenId)])
        .setAdditionalRegisters(main_box.box.additionalRegisters);
    outputs.push(main_box_output);
    // OPINION BOX
    opinion_box_output = new OutputBuilder(BigInt(SAFE_MIN_BOX_VALUE), ergo_tree_address);
    opinion_box_output.addTokens({ tokenId: reputationTokenId, amount: BigInt(token_amount).toString() });
    const propositionBytes = hexToBytes(creatorP2PKAddress.ergoTree);
    if (!propositionBytes) {
        throw new Error(`Could not get proposition bytes from address ${creatorAddressString}.`);
    }
    // R9 holds the content, or its digest in mode id (then the content goes to the content store).
    const encoded = await encodeContent(content, options);
    const new_registers = buildRegisters({
        type_id,
        object: encodeObject(objectToBytes(object_pointer), options.object_mode),
        locked: is_locked,
        owner: propositionBytes,
        positive: polarization,
        content: encoded,
    });
    opinion_box_output.setAdditionalRegisters(new_registers);
    outputs.push(opinion_box_output);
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
 * Generates or modifies a reputation proof by building and submitting a transaction.
 * @param explorerUri The URI of the Ergo explorer to fetch box data.
 * @param token_amount The amount of the token for the new proof box.
 * @param type_id The id of the opinion type: the digest of its formal (R4).
 * @param object_pointer The object of the opinion (R5): a Uint8Array, or `{ hex }` for a string in base 16. No object is an empty R5.
 * @param polarization A boolean indicating the polarization of the opinion.
 * @param content The content associated with the opinion, can be an object or string.
 * @param is_locked A boolean indicating if the opinion is locked.
 * @param main_box The main RPBox containing the reputation tokens to spend.
 * @param signer The signer of the transaction.
 * @param options How the content goes in the box: `content_mode` and `content_store`.
 * @returns The transaction ID if successful, otherwise null.
 */
export async function create_opinion(explorerUri, token_amount, type_id, object_pointer, polarization, content, is_locked = false, main_box, signer = new NautilusSigner(), options = {}) {
    try {
        const builder = await _build_create_opinion(signer, explorerUri, token_amount, type_id, object_pointer, polarization, content, is_locked, main_box, options);
        const result = await signer.finalize(builder);
        if (result.kind === 'submitted') {
            console.log("Transaction ID -> ", result.txId);
            return result.txId;
        }
        // An unsigned-only signer can't return a txId from this browser-shaped API.
        return null;
    }
    catch (e) {
        console.error("Error building or submitting transaction:", e);
        if (typeof alert !== 'undefined')
            alert(`Transaction failed: ${e.message}`);
        return null;
    }
}
/**
 * Signer-aware variant of {@link create_opinion} for non-browser callers
 * (Node, MCP servers, agents). Takes an explicit {@link Signer} and returns the
 * full {@link SignerResult} — either a submitted txId or, for an
 * {@link UnsignedSigner}, the unsigned EIP-12 transaction for external signing.
 * Throws on failure instead of swallowing the error with a browser `alert`.
 */
export async function create_opinion_with_signer(signer, explorerUri, token_amount, type_id, object_pointer, polarization, content, is_locked = false, main_box, options = {}) {
    const builder = await _build_create_opinion(signer, explorerUri, token_amount, type_id, object_pointer, polarization, content, is_locked, main_box, options);
    return signer.finalize(builder);
}
/**
 * Creates a new opinion and returns the TransactionBuilder for chaining.
 * Use this when you need to chain multiple transactions together.
 *
 * @param explorerUri The URI of the Ergo explorer to fetch box data.
 * @param token_amount The amount of the token for the new proof box.
 * @param type_id The id of the opinion type: the digest of its formal (R4).
 * @param object_pointer The object of the opinion (R5): a Uint8Array, or `{ hex }` for a string in base 16. No object is an empty R5.
 * @param polarization A boolean indicating the polarization of the opinion.
 * @param content The content associated with the opinion, can be an object or string.
 * @param is_locked A boolean indicating if the opinion is locked.
 * @param main_box The main RPBox containing the reputation tokens to spend.
 * @returns The TransactionBuilder after .build() for chaining.
 */
export async function create_opinion_chained(explorerUri, token_amount, type_id, object_pointer, polarization, content, is_locked = false, main_box, signer = new NautilusSigner(), options = {}) {
    return _build_create_opinion(signer, explorerUri, token_amount, type_id, object_pointer, polarization, content, is_locked, main_box, options);
}
