import { type RPBox, type ReputationProof, type OpinionType } from "./ReputationProof.js";
import { type ObjectInput } from "./utils.js";
import { type ContentStore } from "./registers.js";
type RegisterValue = {
    renderedValue: string;
    serializedValue: string;
};
type ApiBox = {
    boxId: string;
    value: string | bigint;
    assets: {
        tokenId: string;
        amount: string | bigint;
    }[];
    ergoTree: string;
    creationHeight: number;
    additionalRegisters: {
        R4?: RegisterValue;
        R5?: RegisterValue;
        R6?: RegisterValue;
        R7?: RegisterValue;
        R8?: RegisterValue;
        R9?: RegisterValue;
    };
    index: number;
    transactionId: string;
};
/**
 * Gets the timestamp of a block given its block ID.
 */
export declare function getTimestampFromBlockId(explorerUri: string, blockId: string): Promise<number>;
/**
 * Generic search function for boxes with specific R4 and R5 values.
 * `type_id` is the digest of the formal of the type (R4). `object_pointer` is a Uint8Array or `{ hex }`; `content` as a Uint8Array is the exact R9. `is_locked` is checked on the client:
 * R6 is a pair with the Booleans inside, and the explorer cannot filter by one of them.
 *
 * An object has two forms in R5: the object (mode raw) and its digest (mode digest). With
 * `object_pointer`, the search asks for the two forms, one after the other, and it checks the
 * mode of each box. `offset` and `limit` apply to each form.
 */
export declare function searchBoxes(explorerUri: string, token_id?: string, type_id?: string, object_pointer?: ObjectInput, is_locked?: boolean, polarization?: boolean, content?: string | object | Uint8Array, owner_ergotree?: string, limit?: number, offset?: number): AsyncGenerator<ApiBox[]>;
export declare function updateReputationProofList(explorerUri: string, connected: boolean, availableTypes: Map<string, OpinionType>, search: string | null): Promise<Map<string, ReputationProof>>;
/**
 * Retrieves all boxes (RPBox) associated with a specific ReputationProof.
 * @param proof The ReputationProof object from which to extract the boxes.
 * @returns An array of RPBox objects.
 */
export declare function getAllRPBoxesFromProof(proof: ReputationProof): RPBox[];
/**
 * Finds and returns the ReputationProof to which a specific RPBox belongs.
 * @param box The RPBox for which to find its parent ReputationProof.
 * @param proofs The map of all fetched reputation proofs.
 * @returns The corresponding ReputationProof or 'undefined' if not found.
 */
export declare function getReputationProofFromRPBox(box: RPBox, proofs: Map<string, ReputationProof>): ReputationProof | undefined;
/**
 * Finds the opinions of an id: the boxes of the given types that are in mode `id` and whose R9
 * is the id. The type ids are the digests of the formals (R4). The explorer filters by one
 * R4 at a time, so this makes one search for each type. A box is in the result only if its R6
 * says mode `id`: a box in mode `inline` whose content is 32 bytes is not an opinion with that id.
 * An opinion in mode `inline` is not found this way: read the opinions of the type and
 * calculate the id of each one (`opinionId`).
 * @param id The 32 bytes of the opinion id, or a string in base 16.
 */
export declare function fetchByOpinionId(explorerUri: string, type_ids: string[], id: Uint8Array | {
    hex: string;
}, availableTypes?: Map<string, OpinionType>, limit?: number): Promise<RPBox[]>;
/**
 * Gets the content of the boxes of a proof that are in mode `id`, from a content store.
 * The store gives bytes by their digest, and a box uses them only if their digest is R9.
 * A box whose content the store cannot give keeps its content as null (unknown).
 */
export declare function resolveProofContents(proof: ReputationProof, store: ContentStore): Promise<void>;
/** Gets the content of one box in mode `id` (null if the store cannot give it). */
export declare function resolveBoxContent(box: RPBox, store: ContentStore): Promise<RPBox["content"]>;
export {};
