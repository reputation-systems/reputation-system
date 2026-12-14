import { describe, it, expect } from "vitest";
import {
    parseDescriptor,
    serializeDescriptor,
    formalDigest,
    BUILTIN_TYPES,
    PLAIN_TEXT_TYPE_ID,
    PROOF_DESCRIPTION_TYPE_ID,
    reputation_proof_descriptor,
    typeRegistry,
    opinionTypeFromDescriptor,
    isProofPointer,
    hasOpinionId,
    opinionId,
    formalValue,
    OPINION_ID_CONCEPT_ID,
    REPUTATION_PROOF_ID_CONCEPT_ID,
    OPINION_TYPE_CLASS_ID,
    BLAKE2B_256_HASH_TYPE_ID,
    PROOF_BY_TOKEN_TYPE_ID,
} from "$lib/descriptors";
import { readFileSync } from "node:fs";
import { encodeContent, encodeObject, objectKey, MAX_RAW_OBJECT_BYTES, parseR6, r6Hex, digestOf, resolveContent, MAX_INLINE_CONTENT_BYTES, type ContentStore } from "$lib/registers";
import { convertToRPBox } from "$lib/proofFetch";
import { SColl, SByte } from "@fleet-sdk/serializer";
import { hexToBytes, uint8ArrayToHex } from "$lib/utils";

describe("descriptors", () => {
    it("takes the id only from the formal: tags and prose do not change it", () => {
        const a = `tags: a, b\n\nSome prose.\n\n=== formal\nclass=${OPINION_TYPE_CLASS_ID}\nname=a\n`;
        const b = `tags: other\n\nAnother prose.\nWith two lines.\n\n=== formal\nclass=${OPINION_TYPE_CLASS_ID}\nname=a\n`;
        expect(parseDescriptor(a).digest).to.equal(parseDescriptor(b).digest);
        expect(parseDescriptor(a).digest).to.equal(formalDigest(`class=${OPINION_TYPE_CLASS_ID}\nname=a`));
    });

    it("gives the same id as nodo for the type plain-text", () => {
        // Digest of the id of contract/descriptors/opinion_types/plain-text.descriptor in INDEX.md of nodo
        expect(PLAIN_TEXT_TYPE_ID).to.equal("e7bead0982c7d9b4b5815a12a4086137847e625df841f2df102d993feb526f45");
    });

    it("keeps tags and prose in the built-in types", () => {
        for (const t of BUILTIN_TYPES) {
            expect(t.tags.length).toBeGreaterThan(0);
            expect(t.prose.length).toBeGreaterThan(0);
            expect(t.id).to.match(/^[0-9a-f]{64}$/);
            expect(t.formal).to.contain(`class=${OPINION_TYPE_CLASS_ID}`);
        }
        expect(typeRegistry().get(PROOF_DESCRIPTION_TYPE_ID)?.name).to.equal("proof-description");
    });

    it("round-trips a descriptor file", () => {
        const d = reputation_proof_descriptor;
        const again = parseDescriptor(serializeDescriptor(d));
        expect(again.digest).to.equal(d.digest);
        expect(again.tags).to.deep.equal(d.tags);
        expect(again.prose).to.equal(d.prose);
    });

    it("rejects a file with no marker line", () => {
        expect(() => parseDescriptor("tags: x\n\nprose\n")).toThrow(/=== formal/);
    });
});

describe("registers", () => {
    it("reads R6 as (locked, (object_digest, content_digest)), and not as an older value", () => {
        for (const locked of [false, true]) for (const object_digest of [false, true]) for (const content_digest of [false, true]) {
            expect(parseR6(r6Hex(locked, object_digest, content_digest))).to.deep.equal({ locked, object_digest, content_digest });
        }
        expect(parseR6("0100")).to.equal(null); // the first R6: a Boolean
        expect(parseR6("550001")).to.equal(null); // the second R6: a pair of Booleans
    });

    it("keeps a short object in mode raw and a large one in mode digest", () => {
        const short = new Uint8Array(32).fill(7);
        expect(encodeObject(short)).to.deep.equal({ digest: false, r5: short });
        const large = new Uint8Array(MAX_RAW_OBJECT_BYTES + 1).fill(9);
        const encoded = encodeObject(large);
        expect(encoded.digest).to.equal(true);
        expect(encoded.r5.length).to.equal(32);
        expect(encodeObject(short, "digest").digest).to.equal(true);
        expect(encodeObject(large, "raw")).to.deep.equal({ digest: false, r5: large });
    });

    it("gives one object the same key in the two modes", () => {
        const object = new Uint8Array(64).fill(3);
        const raw = encodeObject(object, "raw");
        const digest = encodeObject(object, "digest");
        expect(objectKey(raw.r5, raw.digest)).to.equal(objectKey(digest.r5, digest.digest));
        expect(objectKey(raw.r5, false)).to.not.equal(objectKey(new Uint8Array(64).fill(4), false));
    });

    it("keeps a short content in mode inline and a large one in mode id", async () => {
        const store: ContentStore = { publish: async () => {}, resolve: async () => null };
        const short = await encodeContent("hello", { content_store: store });
        expect(short.id).to.be.false;
        expect(new TextDecoder().decode(short.r9)).to.equal("hello");

        const large = await encodeContent("x".repeat(MAX_INLINE_CONTENT_BYTES + 1), { content_store: store });
        expect(large.id).to.be.true;
        expect(large.r9.length).to.equal(32);
    });

    it("uses a content from a store only if its digest is R9", async () => {
        const bytes = new TextEncoder().encode('{"a":1}');
        const digest = digestOf(bytes);
        const good: ContentStore = { publish: async () => {}, resolve: async () => bytes };
        const bad: ContentStore = { publish: async () => {}, resolve: async () => new TextEncoder().encode("forged") };
        expect(await resolveContent(digest, good)).to.deep.equal({ a: 1 });
        expect(await resolveContent(digest, bad)).to.equal(null);
    });
});

describe("convertToRPBox", () => {
    const tokenId = "ab".repeat(32);
    function apiBox(r6: string, r9Rendered: string, typeId = PLAIN_TEXT_TYPE_ID): any {
        return {
            boxId: "cd".repeat(32), value: "1000000", ergoTree: "", creationHeight: 1, index: 0, transactionId: "ef".repeat(32), blockId: "",
            assets: [{ tokenId, amount: "5" }],
            additionalRegisters: {
                R4: { serializedValue: SColl(SByte, hexToBytes(typeId)!).toHex(), renderedValue: typeId },
                R5: { serializedValue: "0e00", renderedValue: "" },
                R6: { serializedValue: r6, renderedValue: "(x)" },
                R7: { serializedValue: "0e00", renderedValue: "" },
                R8: { serializedValue: "0101", renderedValue: "true" },
                R9: { serializedValue: "", renderedValue: r9Rendered },
            },
        };
    }

    it("reads a box in mode inline", () => {
        const box = convertToRPBox(apiBox(r6Hex(true, false, false), Buffer.from("hi").toString("hex")), tokenId, typeRegistry())!;
        expect(box.is_locked).to.be.true;
        expect(box.content_mode).to.equal("inline");
        expect(box.content).to.equal("hi");
        expect(box.type.name).to.equal("plain-text");
    });

    it("reads a box in mode id: the content is unknown and R9 is its digest", () => {
        const digest = "12".repeat(32);
        const box = convertToRPBox(apiBox(r6Hex(false, false, true), digest), tokenId, typeRegistry())!;
        expect(box.content_mode).to.equal("id");
        expect(box.content_digest).to.equal(digest);
        expect(box.content).to.equal(null);
    });

    it("skips a box of the old contract (R6 is a Boolean)", () => {
        expect(convertToRPBox(apiBox("0100", ""), tokenId, typeRegistry())).to.equal(null);
    });

    it("gives the type Unknown to an R4 that it does not know", () => {
        const box = convertToRPBox(apiBox(r6Hex(false, false, false), "", "99".repeat(32)), tokenId, typeRegistry())!;
        expect(box.type.name).to.equal("Unknown Type");
        expect(box.type.formal).to.equal("");
    });

    it("tells a proof pointer from the line object that is the id of reputation-proof-id", () => {
        const plain = `tags: a\n\nP.\n\n=== formal\nclass=${OPINION_TYPE_CLASS_ID}\nname=a\nobject=text\n`;
        const pointer = `tags: a\n\nP.\n\n=== formal\nclass=${OPINION_TYPE_CLASS_ID}\nname=a\nobject=${REPUTATION_PROOF_ID_CONCEPT_ID}\n`;
        const label = `tags: a\n\nP.\n\n=== formal\nclass=${OPINION_TYPE_CLASS_ID}\nname=a\nobject=an id\nobject.kind=proof-id\n`;
        expect(isProofPointer(parseDescriptor(plain).formal)).to.equal(false);
        expect(isProofPointer(parseDescriptor(pointer).formal)).to.equal(true);
        // the old label does not make a pointer, and the id has to be the full value of the line
        expect(isProofPointer(parseDescriptor(label).formal)).to.equal(false);
        expect(isProofPointer(`object=${REPUTATION_PROOF_ID_CONCEPT_ID} and more`)).to.equal(false);
        expect(isProofPointer(`object=\nname=${REPUTATION_PROOF_ID_CONCEPT_ID}`)).to.equal(false);
        expect(opinionTypeFromDescriptor(parseDescriptor(pointer)).isRepProof).to.equal(true);
        expect(opinionTypeFromDescriptor(parseDescriptor(plain)).isRepProof).to.equal(false);
        // the line is in the formal, so it changes the id
        expect(parseDescriptor(pointer).digest).to.not.equal(parseDescriptor(plain).digest);
    });

    it("tells a type with an opinion id from the line id", () => {
        expect(hasOpinionId(`id=${OPINION_ID_CONCEPT_ID}\nname=a`)).to.equal(true);
        expect(hasOpinionId("id=something else\nname=a")).to.equal(false);
        expect(hasOpinionId(`object=${OPINION_ID_CONCEPT_ID}`)).to.equal(false);
        expect(hasOpinionId("name=a")).to.equal(false);
    });

    it("gives the ids of the concepts from the digests of their descriptors", () => {
        const proofId = parseDescriptor(readFileSync("src/lib/descriptors/reputation-proof-id.descriptor", "utf8"));
        const opinionIdD = parseDescriptor(readFileSync("src/lib/descriptors/opinion-id.descriptor", "utf8"));
        expect(REPUTATION_PROOF_ID_CONCEPT_ID).to.equal(`${BLAKE2B_256_HASH_TYPE_ID}:${proofId.digest}`);
        expect(OPINION_ID_CONCEPT_ID).to.equal(`${BLAKE2B_256_HASH_TYPE_ID}:${opinionIdD.digest}`);
        // the descriptors name the class concept and the hash by the same ids
        expect(proofId.class.startsWith(`${BLAKE2B_256_HASH_TYPE_ID}:`)).to.equal(true);
        // proof-by-token names the concept of the proof id in its line object
        expect(formalValue(parseDescriptor(readFileSync("src/lib/descriptors/proof-by-token.descriptor", "utf8")).formal, "object"))
            .to.equal(REPUTATION_PROOF_ID_CONCEPT_ID);
        // the class of every built-in type is the id of opinion-type
        for (const t of BUILTIN_TYPES) expect(formalValue(t.formal, "class")).to.equal(OPINION_TYPE_CLASS_ID);
    });

    it("calculates the id of an opinion as blake2b-256 of the bytes of its content", () => {
        const content = new TextEncoder().encode("hello");
        const id = opinionId(content);
        expect(id).to.be.instanceOf(Uint8Array);
        expect(id.length).to.equal(32);
        expect(uint8ArrayToHex(id)).to.equal(formalDigest("hello"));
        expect(uint8ArrayToHex(id)).to.equal(digestOf(content));
        // the same bytes give the same id; one byte more gives another id
        expect(uint8ArrayToHex(opinionId(new TextEncoder().encode("hello")))).to.equal(uint8ArrayToHex(id));
        expect(uint8ArrayToHex(opinionId(new TextEncoder().encode("hello!")))).to.not.equal(uint8ArrayToHex(id));
        // an empty content has an id too
        expect(opinionId(new Uint8Array()).length).to.equal(32);
    });

    it("tells the proof-description type from the other types", () => {
        const t = typeRegistry().get(PROOF_DESCRIPTION_TYPE_ID)!;
        expect(t.name).to.equal("proof-description");
        expect(t.isRepProof).to.equal(false);
    });

    it("marks the built-in proof-by-token as a proof pointer and the other built-ins as not", () => {
        const byId = (id: string) => BUILTIN_TYPES.find((t) => t.id === id)!;
        expect(byId(PROOF_BY_TOKEN_TYPE_ID).isRepProof).to.equal(true);
        expect(byId(PLAIN_TEXT_TYPE_ID).isRepProof).to.equal(false);
        expect(byId(PROOF_DESCRIPTION_TYPE_ID).isRepProof).to.equal(false);
    });
});
