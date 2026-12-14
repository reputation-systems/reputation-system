import { type Amount, type Box } from "@fleet-sdk/core";
export interface ApiBox {
    boxId: string;
    value: string | number;
    ergoTree: string;
    assets: {
        tokenId: string;
        amount: string | number;
    }[];
    creationHeight: number;
    blockId: string;
    additionalRegisters: {
        [key: string]: {
            serializedValue: string;
            renderedValue?: string;
        };
    };
    index: number;
    transactionId: string;
}
/**
 * An opinion type. Its id is the digest of its formal: it is the R4 of the boxes of the type.
 * The tags and the prose give context to a person. They are not a part of the id.
 */
export interface OpinionType {
    /** The 32 bytes of the digest of the formal, in base 16 (R4). */
    id: string;
    name: string;
    /** The line `about` of the formal. */
    description: string;
    tags: string[];
    prose: string;
    formal: string;
    /** The object of an opinion of this type is the id of another proof token. */
    isRepProof: boolean;
}
export interface ReputationProof {
    token_id: string;
    types: OpinionType[];
    total_amount: number;
    owner_ergotree: string;
    owner_serialized: string;
    can_be_spend: boolean;
    current_boxes: RPBox[];
    number_of_boxes: number;
    network: string;
    data: object;
}
export interface RPBox {
    box: Box<Amount>;
    box_id: string;
    type: OpinionType;
    token_id: string;
    token_amount: number;
    /** R5 in base 16: the object (mode `raw`), or the digest of the object (mode `digest`). */
    object_pointer: string;
    /** Mode of R5: `raw` (R5 is the object) or `digest` (R5 is the digest of the object). */
    object_mode: "raw" | "digest";
    is_locked: boolean;
    polarization: boolean;
    /** Mode of R9: `inline` (R9 is the content) or `id` (R9 is the digest of the content). */
    content_mode: "inline" | "id";
    /** In mode `id`, the digest of the content in base 16 (R9). Null in mode `inline`. */
    content_digest: string | null;
    /** The content. In mode `id` it is null until `resolveContent` gets it. */
    content: object | string | null;
}
export declare function token_rendered(proof: ReputationProof): string;
export declare function compute(proof: ReputationProof, target_object_pointer: string): number;
