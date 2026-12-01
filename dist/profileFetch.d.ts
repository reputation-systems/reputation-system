import { type RPBox, type OpinionType, type ReputationProof, type ApiBox } from './ReputationProof.js';
/**
 * Converts an ApiBox to an RPBox (Reputation Proof Box).
 * Returns null if the box is not a valid box of the protocol (R6 must be a pair of Booleans).
 * A box whose R4 is not in `availableTypes` gets the type "Unknown Type": a reader does not use it.
 */
export declare function convertToRPBox(box: ApiBox, token_id: string | null, availableTypes: Map<string, OpinionType>): RPBox | null;
/**
 * Fetches all ReputationProof objects for the connected user.
 */
export declare function fetchAllUserProfiles(explorerUri: string, is_self_defined: boolean | null | undefined, types: string[] | undefined, availableTypes: Map<string, OpinionType>, limit?: number, offset?: number): Promise<ReputationProof[]>;
/**
 * Fetches ALL ReputationProof objects in the network (Global view).
 * Does not filter by R7.
 */
export declare function fetchAllProfiles(explorerUri: string, is_self_defined: boolean | null | undefined, types: string[] | undefined, availableTypes: Map<string, OpinionType>, limit?: number, offset?: number): Promise<ReputationProof[]>;
/**
 * Fetch a specific ReputationProof by its token ID.
 */
export declare function fetchProfileById(explorerUri: string, tokenId: string): Promise<ReputationProof | null>;
