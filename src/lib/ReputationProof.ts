import { type Amount, type Box } from "@fleet-sdk/core";
import { objectKey } from "./registers";
import { get } from 'svelte/store';
import { proofs, compute_deep_level } from "./store";
import { stringToRendered } from "./utils";

// --- CORE TYPES ---

// Minimal definition of the Explorer API response for a box
export interface ApiBox {
    boxId: string;
    value: string | number;
    ergoTree: string;
    assets: { tokenId: string; amount: string | number; }[];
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
    types: OpinionType[];  // Types of the reserve box of the proof (R4 = digest of the formal)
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

// --- ENUMS & UTILITIES ---

export function token_rendered(proof: ReputationProof): string {
    return stringToRendered(proof.token_id);
};

// --- REPUTATION COMPUTATION LOGIC ---

export function compute(proof: ReputationProof, target_object_pointer: string): number {
    const all_proofs = get(proofs);
    return internal_compute(
        all_proofs,
        proof,
        target_object_pointer,
        get(compute_deep_level)
    );
}

function internal_compute(
    all_proofs: Map<string, ReputationProof>,
    proof: ReputationProof,
    target_object_pointer: string,
    deep_level: number
): number {
    console.log(`Compute (deep_level: ${deep_level}) on proof: ${proof.types.map(t => t.name).join(', ')} (${proof.token_id})`);

    return proof.current_boxes.reduce((total, box) => {
        if (proof.total_amount === 0) return total; // Avoid division by zero
        const proportion = box.token_amount / proof.total_amount;
        const boxReputation = computeBoxReputation(all_proofs, proof, box, target_object_pointer, deep_level);
        const signedReputation = (box.polarization ? 1 : -1) * boxReputation;
        return total + (proportion * signedReputation);
    }, 0);
}

function computeBoxReputation(
    all_proofs: Map<string, ReputationProof>,
    parent_proof: ReputationProof,
    box: RPBox,
    target_object_pointer: string,
    deep_level: number
): number {
    // A reader does not use an opinion whose type it does not know.
    if (box.type.formal === "") return 0.00;

    if (parent_proof.types.some(t => t.isRepProof)) {
        // The object of a box that points to a proof is the id of the proof: R5 in mode raw.
        if (box.object_mode === "digest") return 0.00;
        const pointed_token_id = box.object_pointer;
        if (pointed_token_id === parent_proof.token_id) return 0.00;

        const pointed_proof = all_proofs.get(pointed_token_id);
        if (pointed_proof) {
            if (deep_level <= 0) return 0.00;
            return internal_compute(all_proofs, pointed_proof, target_object_pointer, deep_level - 1);
        } else {
            return 0.00;
        }
    } else {
        // One object has one key in the two modes of R5.
        const boxKey = objectKey(box.object_pointer, box.object_mode === "digest");
        return boxKey === objectKey(target_object_pointer, false) ? 1.00 : 0.00;
    }
}