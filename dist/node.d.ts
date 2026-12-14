/**
 * Node entry point for `sigma-reputation-system`.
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
 *   import { create_opinion_with_signer, SeedSigner } from 'sigma-reputation-system/node';
 */
export { type Signer, type SignerResult, type SeedSignerOptions, type UnsignedSignerOptions, NautilusSigner, SeedSigner, UnsignedSigner } from './signer.js';
export { create_opinion_with_signer, create_opinion_chained } from './create_opinion.js';
export { create_proof_with_signer, create_proof_chained } from './create_proof.js';
export { searchBoxes, fetchByOpinionId, getTimestampFromBlockId, resolveProofContents, resolveBoxContent } from './fetch.js';
export { fetchAllUserProofs, fetchAllProofs, convertToRPBox } from './proofFetch.js';
export { explorer_uri, ergo_tree_address, ergo_tree, ergo_tree_hash, PROOF_TOTAL_SUPPLY } from './envs.js';
export { hexToBytes, hexToUtf8, objectToBytes, serializedToRendered, stringToRendered, renderedToString, parseCollByteToHex, generate_pk_proposition, SString } from './utils.js';
export { parseDescriptor, serializeDescriptor, formalDigest, formalValue, opinionTypeFromDescriptor, isProofPointer, hasOpinionId, opinionId, OPINION_ID_CONCEPT_ID, REPUTATION_PROOF_ID_CONCEPT_ID, OPINION_TYPE_CLASS_ID, BLAKE2B_256_HASH_TYPE_ID, typeRegistry, unknownType, BUILTIN_TYPES, PROOF_DESCRIPTION_TYPE_ID, PROOF_BY_TOKEN_TYPE_ID, PLAIN_TEXT_TYPE_ID, reputation_proof_descriptor, protocol_ergo_tree, protocol_id } from './descriptors.js';
export { MAX_INLINE_CONTENT_BYTES, MAX_RAW_OBJECT_BYTES, encodeContent, encodeObject, objectKey, resolveContent, parseR6, r6Hex, digestOf } from './registers.js';
export type { ContentStore, ContentOptions, ContentMode, ObjectMode, EncodedObject, R6 } from './registers.js';
export type { ObjectInput } from './utils.js';
export type { ReputationProof, RPBox, OpinionType, ApiBox } from './ReputationProof.js';
