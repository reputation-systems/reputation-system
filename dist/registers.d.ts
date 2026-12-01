/**
 * The most bytes of content that `auto` mode keeps in R9. A box holds at most 4096 bytes,
 * and the ErgoTree, the tokens and the other registers use a part of them.
 */
export declare const MAX_INLINE_CONTENT_BYTES = 2048;
export type ContentMode = "inline" | "id" | "auto";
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
    /** `inline` (default if the content fits), `id`, or `auto`. Default: `auto`. */
    content_mode?: ContentMode;
    /** Where the content goes in mode `id`. */
    content_store?: ContentStore;
}
export interface EncodedContent {
    /** The second Boolean of R6. */
    id: boolean;
    /** The value of R9: the content, or its digest. */
    r9: Uint8Array;
    /** The content itself, to publish in mode `id`. */
    content: Uint8Array;
}
export declare function digestOf(bytes: Uint8Array): string;
/** The bytes of a content: an object is JSON, a string is UTF-8, null is empty. */
export declare function contentToBytes(content: object | string | null | undefined): Uint8Array;
/** Chooses the mode of a box, and makes the content available in mode `id`. */
export declare function encodeContent(content: object | string | null | undefined, options?: ContentOptions): Promise<EncodedContent>;
/** R6 as a serialized value. */
export declare function r6Hex(locked: boolean, id: boolean): string;
/** Reads R6 from its serialized value. Null if it is not a pair of Booleans. */
export declare function parseR6(serialized: string | undefined | null): {
    locked: boolean;
    id: boolean;
} | null;
export interface RegistersInput {
    /** R4: digest of the formal of the type, in base 16. */
    type_id: string;
    /** R5: the bytes of the object. */
    object: Uint8Array;
    locked: boolean;
    /** The propositionBytes of the owner. */
    owner: Uint8Array;
    positive: boolean;
    content: EncodedContent;
}
/** The registers R4 to R9 of a box of a reputation proof. */
export declare function buildRegisters(input: RegistersInput): {
    R4: string;
    R5: string;
    R6: string;
    R7: string;
    R8: string;
    R9: string;
};
/** Reads the bytes of R9 as the JSON or the text that a publisher wrote. */
export declare function decodeContent(bytes: Uint8Array): string | object | null;
/**
 * Gets the content of a box in mode `id`: asks the store for the digest, and uses the bytes
 * only if their digest is R9. If the store cannot give them, the content is unknown (null).
 */
export declare function resolveContent(digest: string, store: ContentStore): Promise<string | object | null>;
