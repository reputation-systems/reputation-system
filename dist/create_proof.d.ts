import { TransactionBuilder } from '@fleet-sdk/core';
import { type ContentOptions } from './registers.js';
import { type Signer, type SignerResult } from './signer.js';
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
export declare function create_proof(explorerUri: string, total_supply: number, type_id?: string, content?: object | string | null, sacrified_erg?: bigint, sacrified_tokens?: {
    tokenId: string;
    amount: bigint;
}[], signer?: Signer, options?: ContentOptions): Promise<string | null>;
/**
 * Signer-aware variant of {@link create_proof} for non-browser callers.
 * Takes an explicit {@link Signer} and returns the full {@link SignerResult}.
 * Throws on failure instead of using a browser `alert`.
 */
export declare function create_proof_with_signer(signer: Signer, explorerUri: string, total_supply: number, type_id?: string, content?: object | string | null, sacrified_erg?: bigint, sacrified_tokens?: {
    tokenId: string;
    amount: bigint;
}[], options?: ContentOptions): Promise<SignerResult>;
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
export declare function create_proof_chained(total_supply: number, type_id?: string, content?: object | string | null, sacrified_erg?: bigint, sacrified_tokens?: {
    tokenId: string;
    amount: bigint;
}[], signer?: Signer, options?: ContentOptions): Promise<TransactionBuilder>;
