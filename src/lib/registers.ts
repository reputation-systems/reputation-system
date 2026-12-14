/**
 * The registers of a box of a reputation proof (see `descriptors/ergo-reputation-proof.descriptor`).
 *
 *   R4: Coll[Byte]          digest of the formal of the opinion type
 *   R5: Coll[Byte]          object of the opinion (object_digest is false) or the digest of the object (true)
 *   R6: (Boolean, (Boolean, Boolean))  (locked, (object_digest, content_digest))
 *   R7: Coll[Byte]          propositionBytes of the owner
 *   R8: Boolean             positive
 *   R9: Coll[Byte]          content (content_digest is false) or the digest of the content (true)
 */
import { SConstant } from "@fleet-sdk/core";
import { SBool, SByte, SColl, SPair } from "@fleet-sdk/serializer";
import { blake2b256 } from "@fleet-sdk/crypto";
import { stringToBytes } from "@scure/base";
import { hexToBytes, uint8ArrayToHex } from "./utils";

/**
 * The most bytes of content that `auto` mode keeps in R9. A box holds at most 4096 bytes,
 * and the ErgoTree, the tokens and the other registers use a part of them.
 */
export const MAX_INLINE_CONTENT_BYTES = 2048;

export type ContentMode = "inline" | "id" | "auto";

/**
 * The most bytes of object that `auto` mode keeps in R5. A bigger object goes in mode `digest`:
 * R5 holds its blake2b-256 digest. The objects of the types of a node have 32 bytes.
 */
export const MAX_RAW_OBJECT_BYTES = 1024;

/** `raw`: R5 is the object. `digest`: R5 is the digest of the object. `auto`: raw if it fits. */
export type ObjectMode = "raw" | "digest" | "auto";

/**
 * A source of content by digest. In mode `id`, R9 holds the digest of the content, and the
 * content goes in another place. An application gives its own store (for example, the
 * FILE_SOURCE boxes of the source application).
 */
export interface ContentStore {
    /** Makes the bytes available by their digest (blake2b-256, in base 16). */
    publish(content: Uint8Array, digest: string): Promise<void>;
    /** Gets the bytes of a digest, or null if the store does not have them. */
    resolve(digest: string): Promise<Uint8Array | null>;
}

export interface ContentOptions {
    /** `raw`, `digest`, or `auto` (default): the mode of R5. */
    object_mode?: ObjectMode;
    /** `inline` (default if the content fits), `id`, or `auto`. Default: `auto`. */
    content_mode?: ContentMode;
    /** Where the content goes in mode `id`. */
    content_store?: ContentStore;
}

export interface EncodedContent {
    /** content_digest: the third Boolean of R6. */
    id: boolean;
    /** The value of R9: the content, or its digest. */
    r9: Uint8Array;
    /** The content itself, to publish in mode `id`. */
    content: Uint8Array;
}

export function digestOf(bytes: Uint8Array): string {
    return uint8ArrayToHex(blake2b256(bytes));
}

export interface EncodedObject {
    /** object_digest: the second Boolean of R6. */
    digest: boolean;
    /** The value of R5: the object, or its digest. */
    r5: Uint8Array;
}

/** Chooses the mode of R5 for an object. */
export function encodeObject(object: Uint8Array, mode: ObjectMode = "auto"): EncodedObject {
    const digest = mode === "digest" || (mode === "auto" && object.length > MAX_RAW_OBJECT_BYTES);
    return digest ? { digest: true, r5: blake2b256(object) } : { digest: false, r5: object };
}

/**
 * The key of an object: the digest of the object, in base 16. Boxes of one object have one key
 * in the two modes. `r5` is the value of R5, and `object_digest` is the flag of R6.
 */
export function objectKey(r5: Uint8Array | string, object_digest: boolean): string {
    const bytes = typeof r5 === "string" ? hexToBytes(r5) ?? new Uint8Array() : r5;
    return object_digest ? uint8ArrayToHex(bytes) : uint8ArrayToHex(blake2b256(bytes));
}

/** The bytes of a content: an object is JSON, a string is UTF-8, null is empty. */
export function contentToBytes(content: object | string | null | undefined): Uint8Array {
    if (content === null || content === undefined) return new Uint8Array();
    const text = typeof content === "object" ? JSON.stringify(content) : content;
    return stringToBytes("utf8", text);
}

/** Chooses the mode of a box, and makes the content available in mode `id`. */
export async function encodeContent(
    content: object | string | null | undefined,
    options: ContentOptions = {},
): Promise<EncodedContent> {
    const bytes = contentToBytes(content);
    const mode = options.content_mode ?? "auto";
    const id = mode === "id" || (mode === "auto" && bytes.length > MAX_INLINE_CONTENT_BYTES);

    if (!id) {
        if (bytes.length > MAX_INLINE_CONTENT_BYTES * 1.5) {
            throw new Error(
                `The content has ${bytes.length} bytes: it does not fit in a box in mode inline. Use content_mode 'id'.`,
            );
        }
        return { id: false, r9: bytes, content: bytes };
    }

    const digest = digestOf(bytes);
    if (options.content_store) {
        await options.content_store.publish(bytes, digest);
    } else if (mode === "auto") {
        throw new Error(
            `The content has ${bytes.length} bytes: it needs mode 'id', and no content_store is set to publish it.`,
        );
    }
    return { id: true, r9: hexToBytes(digest)!, content: bytes };
}

/** R6 as a serialized value: (locked, (object_digest, content_digest)). */
export function r6Hex(locked: boolean, object_digest: boolean, content_digest: boolean): string {
    return SConstant(SPair(SBool(locked), SPair(SBool(object_digest), SBool(content_digest))));
}

export interface R6 {
    locked: boolean;
    object_digest: boolean;
    content_digest: boolean;
}

const R6_BY_HEX = new Map<string, R6>(
    [false, true].flatMap((locked) =>
        [false, true].flatMap((object_digest) =>
            [false, true].map(
                (content_digest) =>
                    [r6Hex(locked, object_digest, content_digest), { locked, object_digest, content_digest }] as const,
            ),
        ),
    ),
);

/** Reads R6 from its serialized value. Null if it is not (Boolean, (Boolean, Boolean)). */
export function parseR6(serialized: string | undefined | null): R6 | null {
    if (!serialized) return null;
    return R6_BY_HEX.get(serialized.toLowerCase()) ?? null;
}

export interface RegistersInput {
    /** R4: digest of the formal of the type, in base 16. */
    type_id: string;
    /** R5: the object, or its digest, with its mode. */
    object: EncodedObject;
    locked: boolean;
    /** The propositionBytes of the owner. */
    owner: Uint8Array;
    positive: boolean;
    content: EncodedContent;
}

/** The registers R4 to R9 of a box of a reputation proof. */
export function buildRegisters(input: RegistersInput) {
    const type = hexToBytes(input.type_id);
    if (!type || type.length !== 32) {
        throw new Error(`The type id must be 32 bytes in base 16 (the digest of a formal). Got: ${input.type_id}`);
    }
    return {
        R4: SColl(SByte, type).toHex(),
        R5: SColl(SByte, input.object.r5).toHex(),
        R6: r6Hex(input.locked, input.object.digest, input.content.id),
        R7: SColl(SByte, input.owner).toHex(),
        R8: SBool(input.positive).toHex(),
        R9: SColl(SByte, input.content.r9).toHex(),
    };
}

/** Reads the bytes of R9 as the JSON or the text that a publisher wrote. */
export function decodeContent(bytes: Uint8Array): string | object | null {
    if (bytes.length === 0) return null;
    const text = new TextDecoder("utf-8").decode(bytes);
    try {
        return JSON.parse(text);
    } catch {
        return text;
    }
}

/**
 * Gets the content of a box in mode `id`: asks the store for the digest, and uses the bytes
 * only if their digest is R9. If the store cannot give them, the content is unknown (null).
 */
export async function resolveContent(
    digest: string,
    store: ContentStore,
): Promise<string | object | null> {
    const bytes = await store.resolve(digest);
    if (!bytes || digestOf(bytes) !== digest.toLowerCase()) return null;
    return decodeContent(bytes);
}
