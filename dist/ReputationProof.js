import {} from "@fleet-sdk/core";
import { objectKey } from "./registers.js";
import { get } from 'svelte/store';
import { proofs, compute_deep_level } from "./store.js";
import { stringToRendered } from "./utils.js";
// --- ENUMS & UTILITIES ---
export function token_rendered(proof) {
    return stringToRendered(proof.token_id);
}
;
// --- REPUTATION COMPUTATION LOGIC ---
export function compute(proof, target_object_pointer) {
    const all_proofs = get(proofs);
    return internal_compute(all_proofs, proof, target_object_pointer, get(compute_deep_level));
}
function internal_compute(all_proofs, proof, target_object_pointer, deep_level) {
    console.log(`Compute (deep_level: ${deep_level}) on proof: ${proof.types.map(t => t.name).join(', ')} (${proof.token_id})`);
    return proof.current_boxes.reduce((total, box) => {
        if (proof.total_amount === 0)
            return total; // Avoid division by zero
        const proportion = box.token_amount / proof.total_amount;
        const boxReputation = computeBoxReputation(all_proofs, proof, box, target_object_pointer, deep_level);
        const signedReputation = (box.polarization ? 1 : -1) * boxReputation;
        return total + (proportion * signedReputation);
    }, 0);
}
function computeBoxReputation(all_proofs, parent_proof, box, target_object_pointer, deep_level) {
    // A reader does not use an opinion whose type it does not know.
    if (box.type.formal === "")
        return 0.00;
    if (parent_proof.types.some(t => t.isRepProof)) {
        // The object of a box that points to a proof is the id of the proof: R5 in mode raw.
        if (box.object_mode === "digest")
            return 0.00;
        const pointed_token_id = box.object_pointer;
        if (pointed_token_id === parent_proof.token_id)
            return 0.00;
        const pointed_proof = all_proofs.get(pointed_token_id);
        if (pointed_proof) {
            if (deep_level <= 0)
                return 0.00;
            return internal_compute(all_proofs, pointed_proof, target_object_pointer, deep_level - 1);
        }
        else {
            return 0.00;
        }
    }
    else {
        // One object has one key in the two modes of R5.
        const boxKey = objectKey(box.object_pointer, box.object_mode === "digest");
        return boxKey === objectKey(target_object_pointer, false) ? 1.00 : 0.00;
    }
}
