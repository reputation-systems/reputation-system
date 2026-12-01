/**
 * The registers of a box of a reputation proof (see `descriptors/ergo-reputation-proof.descriptor`).
 *
 *   R4: Coll[Byte]          digest of the formal of the opinion type
 *   R5: Coll[Byte]          object of the opinion
 *   R6: (Boolean, Boolean)  (locked, id)
 *   R7: Coll[Byte]          propositionBytes of the owner
 *   R8: Boolean             positive
 *   R9: Coll[Byte]          content (id is false) or the digest of the content (id is true)
 */
import { SConstant } from "@fleet-sdk/core";
import { SBool, SByte, SColl, SPair } from "@fleet-sdk/serializer";
import { blake2b256 } from "@fleet-sdk/crypto";
import { stringToBytes } from "@scure/base";
import { hexToBytes, uint8ArrayToHex } from "./utils.js";
/**
 * The most bytes of content that `auto` mode keeps in R9. A box holds at most 4096 bytes,
 * and the ErgoTree, the tokens and the other registers use a part of them.
 */
export const MAX_INLINE_CONTENT_BYTES = 2048;
export function digestOf(bytes) {
    return uint8ArrayToHex(blake2b256(bytes));
}
/** The bytes of a content: an object is JSON, a string is UTF-8, null is empty. */
export function contentToBytes(content) {
    if (content === null || content === undefined)
        return new Uint8Array();
    const text = typeof content === "object" ? JSON.stringify(content) : content;
    return stringToBytes("utf8", text);
}
/** Chooses the mode of a box, and makes the content available in mode `id`. */
export async function encodeContent(content, options = {}) {
    const bytes = contentToBytes(content);
    const mode = options.content_mode ?? "auto";
    const id = mode === "id" || (mode === "auto" && bytes.length > MAX_INLINE_CONTENT_BYTES);
    if (!id) {
        if (bytes.length > MAX_INLINE_CONTENT_BYTES * 1.5) {
            throw new Error(`The content has ${bytes.length} bytes: it does not fit in a box in mode inline. Use content_mode 'id'.`);
        }
        return { id: false, r9: bytes, content: bytes };
    }
    const digest = digestOf(bytes);
    if (options.content_store) {
        await options.content_store.publish(bytes, digest);
    }
    else if (mode === "auto") {
        throw new Error(`The content has ${bytes.length} bytes: it needs mode 'id', and no content_store is set to publish it.`);
    }
    return { id: true, r9: hexToBytes(digest), content: bytes };
}
/** R6 as a serialized value. */
export function r6Hex(locked, id) {
    return SConstant(SPair(SBool(locked), SBool(id)));
}
const R6_BY_HEX = new Map([false, true].flatMap((locked) => [false, true].map((id) => [r6Hex(locked, id), { locked, id }])));
/** Reads R6 from its serialized value. Null if it is not a pair of Booleans. */
export function parseR6(serialized) {
    if (!serialized)
        return null;
    return R6_BY_HEX.get(serialized.toLowerCase()) ?? null;
}
/** The registers R4 to R9 of a box of a reputation proof. */
export function buildRegisters(input) {
    const type = hexToBytes(input.type_id);
    if (!type || type.length !== 32) {
        throw new Error(`The type id must be 32 bytes in base 16 (the digest of a formal). Got: ${input.type_id}`);
    }
    return {
        R4: SColl(SByte, type).toHex(),
        R5: SColl(SByte, input.object).toHex(),
        R6: r6Hex(input.locked, input.content.id),
        R7: SColl(SByte, input.owner).toHex(),
        R8: SBool(input.positive).toHex(),
        R9: SColl(SByte, input.content.r9).toHex(),
    };
}
/** Reads the bytes of R9 as the JSON or the text that a publisher wrote. */
export function decodeContent(bytes) {
    if (bytes.length === 0)
        return null;
    const text = new TextDecoder("utf-8").decode(bytes);
    try {
        return JSON.parse(text);
    }
    catch {
        return text;
    }
}
/**
 * Gets the content of a box in mode `id`: asks the store for the digest, and uses the bytes
 * only if their digest is R9. If the store cannot give them, the content is unknown (null).
 */
export async function resolveContent(digest, store) {
    const bytes = await store.resolve(digest);
    if (!bytes || digestOf(bytes) !== digest.toLowerCase())
        return null;
    return decodeContent(bytes);
}
