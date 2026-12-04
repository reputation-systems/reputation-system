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
/** The line of a formal that says the object of an opinion is the id of a proof token. */
export declare const PROOF_POINTER_KEY = "object.kind";
export declare const PROOF_POINTER_VALUE = "proof-id";
/** True if the formal says that its object is the id of another proof (a proof pointer). */
export declare function isProofPointer(formal: string): boolean;
/** Makes an OpinionType from a descriptor of the class `opinion-type`. */
export declare function opinionTypeFromDescriptor(d: Descriptor): OpinionType;
/** The descriptor of the protocol: the contract, its registers and its rules. */
export declare const reputation_proof_descriptor: Descriptor;
/** The ErgoTree that the descriptor of the protocol gives (`contract.ergo_tree`). */
export declare const protocol_ergo_tree: string;
/** R4 of the reserve box (profile) of a reputation proof. */
export declare const REPUTATION_PROFILE_TYPE_ID: string;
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
