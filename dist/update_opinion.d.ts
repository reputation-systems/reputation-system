import { TransactionBuilder } from '@fleet-sdk/core';
import { type ContentOptions } from './registers.js';
import { type RPBox } from './ReputationProof.js';
/**
 * Updates an existing opinion box by recreating it with modified parameters.
 * The main_box is optional and only required if token_amount_delta is non-zero.
 *
 * @param explorerUri Explorer URI (kept for compatibility; the contract needs no data input).
 * @param opinion_box The existing opinion box to update (must not be locked).
 * @param polarization Optional new polarization value (true = positive, false = negative).
 * @param content Optional new content (text, JSON object, or null). Pass undefined to keep existing.
 * @param token_amount_delta Change in reputation tokens: positive to add, negative to remove. Requires main_box.
 * @param extra_erg Optional extra ERG to add on top of the existing opinion_box value.
 * @param is_locked Optional flag to lock the opinion box (only false -> true transition allowed).
 * @param main_box Optional main box to use for reputation token adjustments. Required if token_amount_delta != 0.
 * @param options How a new content goes in the box: `content_mode` and `content_store`.
 * @returns The transaction ID if successful, otherwise null.
 */
export declare function update_opinion(explorerUri: string, opinion_box: RPBox, polarization?: boolean, content?: object | string | null, token_amount_delta?: number, extra_erg?: bigint, is_locked?: boolean, main_box?: RPBox, options?: ContentOptions): Promise<string | null>;
/**
 * Updates an existing opinion and returns the TransactionBuilder for chaining.
 * Use this when you need to chain multiple transactions together.
 *
 * @param explorerUri Explorer URI (kept for compatibility; the contract needs no data input).
 * @param opinion_box The existing opinion box to update (must not be locked).
 * @param polarization Optional new polarization value (true = positive, false = negative).
 * @param content Optional new content (text, JSON object, or null). Pass undefined to keep existing.
 * @param token_amount_delta Change in reputation tokens: positive to add, negative to remove. Requires main_box.
 * @param extra_erg Optional extra ERG to add on top of the existing opinion_box value.
 * @param is_locked Optional flag to lock the opinion box (only false -> true transition allowed).
 * @param main_box Optional main box to use for reputation token adjustments. Required if token_amount_delta != 0.
 * @param options How a new content goes in the box: `content_mode` and `content_store`.
 * @returns The TransactionBuilder after .build() for chaining.
 */
export declare function update_opinion_chained(explorerUri: string, opinion_box: RPBox, polarization?: boolean, content?: object | string | null, token_amount_delta?: number, extra_erg?: bigint, is_locked?: boolean, main_box?: RPBox, options?: ContentOptions): Promise<TransactionBuilder>;
