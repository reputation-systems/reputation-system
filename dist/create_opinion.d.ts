import { TransactionBuilder } from '@fleet-sdk/core';
import { type ObjectInput } from './utils.js';
import { type ContentOptions } from './registers.js';
import { type RPBox } from './ReputationProof.js';
import { type Signer, type SignerResult } from './signer.js';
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
export declare function create_opinion(explorerUri: string, token_amount: number, type_id: string, object_pointer: ObjectInput | undefined, polarization: boolean, content: object | string | null, is_locked: boolean | undefined, main_box: RPBox, signer?: Signer, options?: ContentOptions): Promise<string | null>;
/**
 * Signer-aware variant of {@link create_opinion} for non-browser callers
 * (Node, MCP servers, agents). Takes an explicit {@link Signer} and returns the
 * full {@link SignerResult} — either a submitted txId or, for an
 * {@link UnsignedSigner}, the unsigned EIP-12 transaction for external signing.
 * Throws on failure instead of swallowing the error with a browser `alert`.
 */
export declare function create_opinion_with_signer(signer: Signer, explorerUri: string, token_amount: number, type_id: string, object_pointer: ObjectInput | undefined, polarization: boolean, content: object | string | null, is_locked: boolean | undefined, main_box: RPBox, options?: ContentOptions): Promise<SignerResult>;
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
export declare function create_opinion_chained(explorerUri: string, token_amount: number, type_id: string, object_pointer: ObjectInput | undefined, polarization: boolean, content: object | string | null, is_locked: boolean | undefined, main_box: RPBox, signer?: Signer, options?: ContentOptions): Promise<TransactionBuilder>;
