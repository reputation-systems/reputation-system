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
import { buildRegisters, encodeContent, encodeObject, type ContentOptions } from './registers';
import { type RPBox } from '$lib/ReputationProof';
import { type Signer, type SignerResult, NautilusSigner } from './signer';

/**
 * Internal function that builds the create_opinion transaction.
 * Returns the built TransactionBuilder for chaining or execution.
 * Reads wallet address / UTXOs / height through the supplied `signer`.
 */
async function _build_create_opinion(
    signer: Signer,
    explorerUri: string,
    token_amount: number,
    type_id: string,
    object_pointer: ObjectInput | undefined,
    polarization: boolean,
    content: object | string | null,
    is_locked: boolean = false,
    main_box: RPBox,
    options: ContentOptions = {}
): Promise<TransactionBuilder> {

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
    const inputs: Box<Amount>[] = [main_box.box, ...utxos];
    const outputs: OutputBuilder[] = [];

    // MAIN BOX
    let opinion_box_output: OutputBuilder;
    let main_box_output: OutputBuilder | null = null;

    const reputationTokenId = main_box.token_id;

    let totalReputationAvailable = main_box.box.assets.reduce((sum, asset) => {
        if (asset.tokenId === reputationTokenId) {
            return sum + BigInt(asset.amount);
        } else {
            return 0n;
        }
    }, 0n) - BigInt(token_amount);

    main_box_output = new OutputBuilder(main_box.box.value, ergo_tree_address)
        .addTokens([{ tokenId: reputationTokenId!, amount: totalReputationAvailable.toString() }, ...main_box.box.assets.filter(a => a.tokenId !== reputationTokenId)])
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
export async function create_opinion(
    explorerUri: string,
    token_amount: number,
    type_id: string,
    object_pointer: ObjectInput | undefined,
    polarization: boolean,
    content: object | string | null,
    is_locked: boolean = false,
    main_box: RPBox,
    signer: Signer = new NautilusSigner(),
    options: ContentOptions = {}
): Promise<string | null> {
    try {
        const builder = await _build_create_opinion(
            signer,
            explorerUri,
            token_amount,
            type_id,
            object_pointer,
            polarization,
            content,
            is_locked,
            main_box,
            options
        );

        const result = await signer.finalize(builder);
        if (result.kind === 'submitted') {
            console.log("Transaction ID -> ", result.txId);
            return result.txId;
        }
        // An unsigned-only signer can't return a txId from this browser-shaped API.
        return null;

    } catch (e: any) {
        console.error("Error building or submitting transaction:", e);
        if (typeof alert !== 'undefined') alert(`Transaction failed: ${e.message}`);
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
export async function create_opinion_with_signer(
    signer: Signer,
    explorerUri: string,
    token_amount: number,
    type_id: string,
    object_pointer: ObjectInput | undefined,
    polarization: boolean,
    content: object | string | null,
    is_locked: boolean = false,
    main_box: RPBox,
    options: ContentOptions = {}
): Promise<SignerResult> {
    const builder = await _build_create_opinion(
        signer,
        explorerUri,
        token_amount,
        type_id,
        object_pointer,
        polarization,
        content,
        is_locked,
        main_box,
        options
    );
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
export async function create_opinion_chained(
    explorerUri: string,
    token_amount: number,
    type_id: string,
    object_pointer: ObjectInput | undefined,
    polarization: boolean,
    content: object | string | null,
    is_locked: boolean = false,
    main_box: RPBox,
    signer: Signer = new NautilusSigner(),
    options: ContentOptions = {}
): Promise<TransactionBuilder> {
    return _build_create_opinion(
        signer,
        explorerUri,
        token_amount,
        type_id,
        object_pointer,
        polarization,
        content,
        is_locked,
        main_box,
        options
    );
}
