/**
 * Node entry point for `reputation-system`.
 *
 * The default entry (`index.ts`) re-exports Svelte components and is resolved
 * through the `"svelte"` export condition, so plain Node (agents, MCP servers,
 * CI) cannot import it. This entry exposes ONLY the headless, Node-safe surface:
 * the publish functions, the signer abstraction, the fetch/search helpers, the
 * derived contract constants, and the serializer utilities — no `.svelte`
 * imports anywhere in its dependency graph.
 *
 * Consume it via the `"./node"` subpath:
 *
 *   import { create_opinion_with_signer, SeedSigner } from 'reputation-system/node';
 */
// --- Signer abstraction ---
export { NautilusSigner, SeedSigner, UnsignedSigner } from './signer.js';
// --- Publish functions (signer-aware) ---
export { create_opinion_with_signer, create_opinion_chained } from './create_opinion.js';
export { create_profile_with_signer, create_profile_chained } from './create_profile.js';
// --- Read / fetch helpers ---
export { searchBoxes, getTimestampFromBlockId, resolveProofContents, resolveBoxContent } from './fetch.js';
export { fetchAllUserProfiles, fetchAllProfiles, convertToRPBox } from './profileFetch.js';
// --- Derived contract constants (needed to build/search reputation boxes) ---
export { explorer_uri, ergo_tree_address, ergo_tree, ergo_tree_hash, PROFILE_TOTAL_SUPPLY } from './envs.js';
// --- Serializer / parsing utilities ---
export { hexToBytes, hexToUtf8, hexOrUtf8ToBytes, serializedToRendered, stringToRendered, renderedToString, parseCollByteToHex, generate_pk_proposition, SString } from './utils.js';
// --- Descriptors and opinion types ---
export { parseDescriptor, serializeDescriptor, formalDigest, formalValue, opinionTypeFromDescriptor, typeRegistry, unknownType, BUILTIN_TYPES, REPUTATION_PROFILE_TYPE_ID, PROOF_BY_TOKEN_TYPE_ID, PLAIN_TEXT_TYPE_ID, reputation_proof_descriptor, protocol_ergo_tree } from './descriptors.js';
export { MAX_INLINE_CONTENT_BYTES, encodeContent, resolveContent, parseR6, r6Hex, digestOf } from './registers.js';
