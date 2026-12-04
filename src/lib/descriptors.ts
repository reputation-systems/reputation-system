import { blake2b256 } from "@fleet-sdk/crypto";
import type { OpinionType } from "./ReputationProof";

import REPUTATION_PROOF_DESCRIPTOR from "./descriptors/ergo-reputation-proof.descriptor";
import REPUTATION_PROFILE_DESCRIPTOR from "./descriptors/reputation-profile.descriptor";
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

/** The line of a formal that says the object of an opinion is the id of a proof token. */
export const PROOF_POINTER_KEY = "object.kind";
export const PROOF_POINTER_VALUE = "proof-id";

/** True if the formal says that its object is the id of another proof (a proof pointer). */
export function isProofPointer(formal: string): boolean {
    return formalValue(formal, PROOF_POINTER_KEY) === PROOF_POINTER_VALUE;
}

/** Makes an OpinionType from a descriptor of the class `opinion-type`. */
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

/** The ErgoTree that the descriptor of the protocol gives (`contract.ergo_tree`). */
export const protocol_ergo_tree = formalValue(reputation_proof_descriptor.formal, "contract.ergo_tree");

// --- Built-in opinion types ---

const profileDescriptor = parseDescriptor(REPUTATION_PROFILE_DESCRIPTOR);
const plainTextDescriptor = parseDescriptor(PLAIN_TEXT_DESCRIPTOR);
const proofByTokenDescriptor = parseDescriptor(PROOF_BY_TOKEN_DESCRIPTOR);

/** R4 of the reserve box (profile) of a reputation proof. */
export const REPUTATION_PROFILE_TYPE_ID = profileDescriptor.digest;
/** R4 of an opinion of a proof about another proof. */
export const PROOF_BY_TOKEN_TYPE_ID = proofByTokenDescriptor.digest;
/** R4 of an opinion about a text. */
export const PLAIN_TEXT_TYPE_ID = plainTextDescriptor.digest;

/** The opinion types that this library knows. Applications add their own. */
export const BUILTIN_TYPES: OpinionType[] = [
    opinionTypeFromDescriptor(profileDescriptor),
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
