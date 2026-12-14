import { blake2b256 } from "@fleet-sdk/crypto";
import type { OpinionType } from "./ReputationProof";

import REPUTATION_PROOF_DESCRIPTOR from "./descriptors/ergo-reputation-proof.descriptor";
import PROOF_DESCRIPTION_DESCRIPTOR from "./descriptors/proof-description.descriptor";
import OPINION_ID_DESCRIPTOR from "./descriptors/opinion-id.descriptor";
import REPUTATION_PROOF_ID_DESCRIPTOR from "./descriptors/reputation-proof-id.descriptor";
import PLAIN_TEXT_DESCRIPTOR from "./descriptors/plain-text.descriptor";
import PROOF_BY_TOKEN_DESCRIPTOR from "./descriptors/proof-by-token.descriptor";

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

const MARKER = "\n=== formal\n";

function toHex(bytes: Uint8Array): string {
    return [...bytes].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/** The 32 bytes of the digest of a formal, in base 16. This is the R4 of a box. */
export function formalDigest(formal: string | Uint8Array): string {
    const bytes = typeof formal === "string" ? new TextEncoder().encode(formal) : formal;
    return toHex(blake2b256(bytes));
}

/** The value of the first line `key=` of a formal, or "". */
export function formalValue(formal: string, key: string): string {
    const prefix = `${key}=`;
    for (const line of formal.split("\n")) {
        if (line.startsWith(prefix)) return line.slice(prefix.length);
    }
    return "";
}

/**
 * Reads the text of a descriptor file.
 * The first line is `tags:`. The marker line `=== formal` starts the formal. The formal is
 * all the text after the marker line, without the last newline.
 */
export function parseDescriptor(text: string): Descriptor {
    if (!text.endsWith("\n")) throw new Error("The descriptor must end with a newline.");
    if (!text.startsWith("tags:")) throw new Error("The first line of the descriptor must start with 'tags:'.");
    if (text.includes("\r")) throw new Error("The descriptor must use LF line ends only.");
    const at = text.indexOf(MARKER);
    if (at < 0) throw new Error("The descriptor has no line '=== formal'.");

    const head = text.slice(0, at);
    const formal = text.slice(at + MARKER.length, -1);
    if (!formal) throw new Error("The formal of the descriptor is empty.");

    const newline = head.indexOf("\n");
    const first = newline < 0 ? head : head.slice(0, newline);
    const prose = newline < 0 ? "" : head.slice(newline + 1).replace(/^\n+|\n+$/g, "");
    const tags = first
        .slice("tags:".length)
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

    return {
        tags,
        prose,
        formal,
        name: formalValue(formal, "name"),
        class: formalValue(formal, "class"),
        digest: formalDigest(formal),
    };
}

/** Writes a descriptor as the text of a descriptor file. */
export function serializeDescriptor(d: { tags: string[]; prose: string; formal: string }): string {
    return `tags: ${d.tags.join(", ")}\n\n${d.prose.trim()}\n\n=== formal\n${d.formal}\n`;
}

// --- Concepts that a formal names by id ---

const opinionIdDescriptor = parseDescriptor(OPINION_ID_DESCRIPTOR);
const reputationProofIdDescriptor = parseDescriptor(REPUTATION_PROOF_ID_DESCRIPTOR);

/**
 * The id of a descriptor of nodo has the form `<Hash.type>:<digest>` (celaut.proto). This is the
 * Hash.type of blake2b-256, the hash that this library uses.
 */
export const BLAKE2B_256_HASH_TYPE_ID = "0e5751c026e543b2e8ab2eb06099daa1d1e5df47778f7787faab45cdf12fe3a8";

/** Id of the class `opinion-type` (the line `class` of the formal of every opinion type). */
export const OPINION_TYPE_CLASS_ID = `${BLAKE2B_256_HASH_TYPE_ID}:2fa35594ec265ba309faa3a60dd83442646a2fc9c0300650eef442fd0d6365e2`;

/** Id of the concept `opinion-id`: a type that has it in its line `id` gives an id to its opinions. */
export const OPINION_ID_CONCEPT_ID = `${BLAKE2B_256_HASH_TYPE_ID}:${opinionIdDescriptor.digest}`;
/** Id of the concept `reputation-proof-id`: a type that has it in its line `object` points to a proof. */
export const REPUTATION_PROOF_ID_CONCEPT_ID = `${BLAKE2B_256_HASH_TYPE_ID}:${reputationProofIdDescriptor.digest}`;

/** True if the formal says that its object is the id of another proof (a proof pointer). */
export function isProofPointer(formal: string): boolean {
    return formalValue(formal, "object") === REPUTATION_PROOF_ID_CONCEPT_ID;
}

/** True if the formal says that the opinions of its type have an opinion id (the line `id`). */
export function hasOpinionId(formal: string): boolean {
    return formalValue(formal, "id") === OPINION_ID_CONCEPT_ID;
}

/**
 * The id of an opinion: blake2b-256 of the bytes of its content, as 32 bytes. In mode id of
 * the protocol ergo-reputation-proof, this is the R9 of the box.
 */
export function opinionId(content: Uint8Array): Uint8Array {
    return blake2b256(content);
}

/** Makes an OpinionType from a descriptor whose class is `opinion-type` (OPINION_TYPE_CLASS_ID). */
export function opinionTypeFromDescriptor(d: Descriptor): OpinionType {
    return {
        id: d.digest,
        name: d.name || d.tags[0] || d.digest.slice(0, 8),
        description: formalValue(d.formal, "about"),
        tags: d.tags,
        prose: d.prose,
        formal: d.formal,
        isRepProof: isProofPointer(d.formal),
    };
}

// --- The contract (protocol) ---

/** The descriptor of the protocol: the contract, its registers and its rules. */
export const reputation_proof_descriptor = parseDescriptor(REPUTATION_PROOF_DESCRIPTOR);

/** The id of the protocol: `<hash type>:<digest of its formal>`. */
export const protocol_id = `${BLAKE2B_256_HASH_TYPE_ID}:${reputation_proof_descriptor.digest}`;

/** The ErgoTree that the descriptor of the protocol gives (`contract.ergo_tree`). */
export const protocol_ergo_tree = formalValue(reputation_proof_descriptor.formal, "contract.ergo_tree");

// --- Built-in opinion types ---

const proofDescriptionDescriptor = parseDescriptor(PROOF_DESCRIPTION_DESCRIPTOR);
const plainTextDescriptor = parseDescriptor(PLAIN_TEXT_DESCRIPTOR);
const proofByTokenDescriptor = parseDescriptor(PROOF_BY_TOKEN_DESCRIPTOR);

/** R4 of the reserve box of a reputation proof: the opinion of the proof about itself. */
export const PROOF_DESCRIPTION_TYPE_ID = proofDescriptionDescriptor.digest;
/** R4 of an opinion of a proof about another proof. */
export const PROOF_BY_TOKEN_TYPE_ID = proofByTokenDescriptor.digest;
/** R4 of an opinion about a text. */
export const PLAIN_TEXT_TYPE_ID = plainTextDescriptor.digest;

/** The opinion types that this library knows. Applications add their own. */
export const BUILTIN_TYPES: OpinionType[] = [
    opinionTypeFromDescriptor(proofDescriptionDescriptor),
    opinionTypeFromDescriptor(proofByTokenDescriptor),
    opinionTypeFromDescriptor(plainTextDescriptor),
];

/** A Map of known types by id. A reader does not use an opinion whose type it does not know. */
export function typeRegistry(...lists: OpinionType[][]): Map<string, OpinionType> {
    const map = new Map<string, OpinionType>();
    for (const t of [...BUILTIN_TYPES, ...lists.flat()]) map.set(t.id, t);
    return map;
}

/** The type of an unknown R4: the reader shows it and does not use it. */
export function unknownType(id: string): OpinionType {
    return {
        id,
        name: "Unknown Type",
        description: "The formal of this type is not known.",
        tags: [],
        prose: "",
        formal: "",
        isRepProof: false,
    };
}
