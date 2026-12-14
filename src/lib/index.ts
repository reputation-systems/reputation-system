// --- Functions ---
export { create_proof, create_proof_chained } from './create_proof';
export { create_opinion, create_opinion_chained } from './create_opinion';
export { update_opinion, update_opinion_chained } from './update_opinion';
export { remove_opinion, remove_opinion_chained } from './remove_opinion';
export { sacrifice_assets, sacrifice_assets_chained } from './sacrifice_assets';
export { update_boxes, update_boxes_chained } from './update_boxes';

export {
    searchBoxes,
    fetchByOpinionId,
    getTimestampFromBlockId,
    resolveProofContents,
    resolveBoxContent
} from './fetch'
export { fetchAllUserProofs, fetchAllProofs, convertToRPBox, fetchProofById,  } from './proofFetch';
export {
    calculate_reputation,
    total_burned_string,
    total_burned,
} from './utils';

// --- Types ---
export type { ReputationProof, RPBox, OpinionType, ApiBox } from './ReputationProof';
export type { ContentStore, ContentOptions, ContentMode, ObjectMode, EncodedObject, R6 } from './registers';
export type { ObjectInput } from './utils';
export type { Descriptor } from './descriptors';
export type { OutputConfig } from './update_boxes';
export type { ProfileTheme } from './components/types';

// --- Svelte components ---
export { registerType, types as opinion_types } from './store';
export { default as Profile } from './components/views/Profile.svelte';

// --- Contract (derived from the script of the protocol descriptor) ---
export { ergo_tree, ergo_tree_hash, ergo_tree_address } from './envs';

// --- Contracts ---
export { default as reputation_proof_contract } from './contracts/reputation_proof.es';
export { default as reputation_proof_descriptor_text } from './descriptors/ergo-reputation-proof.descriptor';

// --- Descriptors and opinion types ---
export {
    parseDescriptor,
    serializeDescriptor,
    formalDigest,
    formalValue,
    opinionTypeFromDescriptor,
    isProofPointer,
    hasOpinionId,
    opinionId,
    OPINION_ID_CONCEPT_ID,
    REPUTATION_PROOF_ID_CONCEPT_ID,
    OPINION_TYPE_CLASS_ID,
    BLAKE2B_256_HASH_TYPE_ID,
    typeRegistry,
    unknownType,
    BUILTIN_TYPES,
    PROOF_DESCRIPTION_TYPE_ID,
    PROOF_BY_TOKEN_TYPE_ID,
    PLAIN_TEXT_TYPE_ID,
    reputation_proof_descriptor,
    protocol_ergo_tree,
    protocol_id
} from './descriptors';
export {
    MAX_INLINE_CONTENT_BYTES,
    MAX_RAW_OBJECT_BYTES,
    encodeContent,
    encodeObject,
    objectKey,
    resolveContent,
    parseR6,
    r6Hex,
    digestOf
} from './registers';
