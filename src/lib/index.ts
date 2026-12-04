// --- Functions ---
export { create_profile, create_profile_chained } from './create_profile';
export { create_opinion, create_opinion_chained } from './create_opinion';
export { update_opinion, update_opinion_chained } from './update_opinion';
export { remove_opinion, remove_opinion_chained } from './remove_opinion';
export { sacrifice_assets, sacrifice_assets_chained } from './sacrifice_assets';
export { update_boxes, update_boxes_chained } from './update_boxes';

export {
    searchBoxes,
    getTimestampFromBlockId,
    resolveProofContents,
    resolveBoxContent
} from './fetch'
export { fetchAllUserProfiles, fetchAllProfiles, convertToRPBox, fetchProfileById,  } from './profileFetch';
export {
    calculate_reputation,
    total_burned_string,
    total_burned,
} from './utils';

// --- Types ---
export type { ReputationProof, RPBox, OpinionType, ApiBox } from './ReputationProof';
export type { ContentStore, ContentOptions, ContentMode } from './registers';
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
    PROOF_POINTER_KEY,
    PROOF_POINTER_VALUE,
    typeRegistry,
    unknownType,
    BUILTIN_TYPES,
    REPUTATION_PROFILE_TYPE_ID,
    PROOF_BY_TOKEN_TYPE_ID,
    PLAIN_TEXT_TYPE_ID,
    reputation_proof_descriptor,
    protocol_ergo_tree
} from './descriptors';
export {
    MAX_INLINE_CONTENT_BYTES,
    encodeContent,
    resolveContent,
    parseR6,
    r6Hex,
    digestOf
} from './registers';
