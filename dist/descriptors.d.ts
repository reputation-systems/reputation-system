import type { OpinionType } from "./ReputationProof.js";
/**
 * A descriptor file: tags, prose and formal.
 * Only the formal gives the identity of a descriptor. Tags and prose give context.
 */
export interface Descriptor {
    tags: string[];
    prose: string;
    formal: string;
    /** Value of the line `name=` of the formal, if it has one. */
    name: string;
    /** Value of the line `class=` of the formal, if it has one. */
    class: string;
    /** Digest of the formal, in base 16 (blake2b-256). It is the digest part of the id. */
    digest: string;
}
/** The 32 bytes of the digest of a formal, in base 16. This is the R4 of a box. */
export declare function formalDigest(formal: string | Uint8Array): string;
/** The value of the first line `key=` of a formal, or "". */
export declare function formalValue(formal: string, key: string): string;
/**
 * Reads the text of a descriptor file.
 * The first line is `tags:`. The marker line `=== formal` starts the formal. The formal is
 * all the text after the marker line, without the last newline.
 */
export declare function parseDescriptor(text: string): Descriptor;
/** Writes a descriptor as the text of a descriptor file. */
export declare function serializeDescriptor(d: {
    tags: string[];
    prose: string;
    formal: string;
}): string;
/**
 * The id of a descriptor of nodo has the form `<Hash.type>:<digest>` (celaut.proto). This is the
 * Hash.type of blake2b-256, the hash that this library uses.
 */
export declare const BLAKE2B_256_HASH_TYPE_ID = "0e5751c026e543b2e8ab2eb06099daa1d1e5df47778f7787faab45cdf12fe3a8";
/** Id of the class `opinion-type` (the line `class` of the formal of every opinion type). */
export declare const OPINION_TYPE_CLASS_ID = "0e5751c026e543b2e8ab2eb06099daa1d1e5df47778f7787faab45cdf12fe3a8:2fa35594ec265ba309faa3a60dd83442646a2fc9c0300650eef442fd0d6365e2";
/** Id of the concept `opinion-id`: a type that has it in its line `id` gives an id to its opinions. */
export declare const OPINION_ID_CONCEPT_ID: string;
/** Id of the concept `reputation-proof-id`: a type that has it in its line `object` points to a proof. */
export declare const REPUTATION_PROOF_ID_CONCEPT_ID: string;
/** True if the formal says that its object is the id of another proof (a proof pointer). */
export declare function isProofPointer(formal: string): boolean;
/** True if the formal says that the opinions of its type have an opinion id (the line `id`). */
export declare function hasOpinionId(formal: string): boolean;
/**
 * The id of an opinion: blake2b-256 of the bytes of its content, as 32 bytes. In mode id of
 * the protocol ergo-reputation-proof, this is the R9 of the box.
 */
export declare function opinionId(content: Uint8Array): Uint8Array;
/** Makes an OpinionType from a descriptor whose class is `opinion-type` (OPINION_TYPE_CLASS_ID). */
export declare function opinionTypeFromDescriptor(d: Descriptor): OpinionType;
/** The descriptor of the protocol: the contract, its registers and its rules. */
export declare const reputation_proof_descriptor: Descriptor;
/** The id of the protocol: `<hash type>:<digest of its formal>`. */
export declare const protocol_id: string;
/** The ErgoTree that the descriptor of the protocol gives (`contract.ergo_tree`). */
export declare const protocol_ergo_tree: string;
/** R4 of the reserve box of a reputation proof: the opinion of the proof about itself. */
export declare const PROOF_DESCRIPTION_TYPE_ID: string;
/** R4 of an opinion of a proof about another proof. */
export declare const PROOF_BY_TOKEN_TYPE_ID: string;
/** R4 of an opinion about a text. */
export declare const PLAIN_TEXT_TYPE_ID: string;
/** The opinion types that this library knows. Applications add their own. */
export declare const BUILTIN_TYPES: OpinionType[];
/** A Map of known types by id. A reader does not use an opinion whose type it does not know. */
export declare function typeRegistry(...lists: OpinionType[][]): Map<string, OpinionType>;
/** The type of an unknown R4: the reader shows it and does not use it. */
export declare function unknownType(id: string): OpinionType;
