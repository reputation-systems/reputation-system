import { describe, it, expect } from "vitest";
import {
    parseDescriptor,
    serializeDescriptor,
    formalDigest,
    BUILTIN_TYPES,
    PLAIN_TEXT_TYPE_ID,
    REPUTATION_PROFILE_TYPE_ID,
    reputation_proof_descriptor,
    typeRegistry,
    opinionTypeFromDescriptor,
    isProofPointer,
    PROOF_BY_TOKEN_TYPE_ID,
} from "$lib/descriptors";
import { encodeContent, parseR6, r6Hex, digestOf, resolveContent, MAX_INLINE_CONTENT_BYTES, type ContentStore } from "$lib/registers";
import { convertToRPBox } from "$lib/profileFetch";
import { SColl, SByte } from "@fleet-sdk/serializer";
import { hexToBytes } from "$lib/utils";

describe("descriptors", () => {
    it("takes the id only from the formal: tags and prose do not change it", () => {
        const a = "tags: a, b\n\nSome prose.\n\n=== formal\nclass=opinion-type\nname=a\n";
        const b = "tags: other\n\nAnother prose.\nWith two lines.\n\n=== formal\nclass=opinion-type\nname=a\n";
        expect(parseDescriptor(a).digest).to.equal(parseDescriptor(b).digest);
        expect(parseDescriptor(a).digest).to.equal(formalDigest("class=opinion-type\nname=a"));
    });

    it("gives the same id as nodo for the type plain-text", () => {
        // Id of contract/descriptors/opinion_types/plain-text.descriptor in INDEX.md of nodo
        expect(PLAIN_TEXT_TYPE_ID).to.equal("72a5128292bef6d9ac373c8f7c778c2816f386bd9d303ef006bad069296c863e");
    });

    it("keeps tags and prose in the built-in types", () => {
        for (const t of BUILTIN_TYPES) {
            expect(t.tags.length).toBeGreaterThan(0);
            expect(t.prose.length).toBeGreaterThan(0);
            expect(t.id).to.match(/^[0-9a-f]{64}$/);
            expect(t.formal).to.contain("class=opinion-type");
        }
        expect(typeRegistry().get(REPUTATION_PROFILE_TYPE_ID)?.name).to.equal("reputation-profile");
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
    it("reads R6 as a pair of Booleans, and not as a Boolean", () => {
        for (const locked of [false, true]) for (const id of [false, true]) {
            expect(parseR6(r6Hex(locked, id))).to.deep.equal({ locked, id });
        }
        expect(parseR6("0100")).to.equal(null); // the old R6: a Boolean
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
        const box = convertToRPBox(apiBox(r6Hex(true, false), Buffer.from("hi").toString("hex")), tokenId, typeRegistry())!;
        expect(box.is_locked).to.be.true;
        expect(box.content_mode).to.equal("inline");
        expect(box.content).to.equal("hi");
        expect(box.type.name).to.equal("plain-text");
    });

    it("reads a box in mode id: the content is unknown and R9 is its digest", () => {
        const digest = "12".repeat(32);
        const box = convertToRPBox(apiBox(r6Hex(false, true), digest), tokenId, typeRegistry())!;
        expect(box.content_mode).to.equal("id");
        expect(box.content_digest).to.equal(digest);
        expect(box.content).to.equal(null);
    });

    it("skips a box of the old contract (R6 is a Boolean)", () => {
        expect(convertToRPBox(apiBox("0100", ""), tokenId, typeRegistry())).to.equal(null);
    });

    it("gives the type Unknown to an R4 that it does not know", () => {
        const box = convertToRPBox(apiBox(r6Hex(false, false), "", "99".repeat(32)), tokenId, typeRegistry())!;
        expect(box.type.name).to.equal("Unknown Type");
        expect(box.type.formal).to.equal("");
    });

    it("tells a proof pointer from the line object.kind=proof-id of the formal, not from a flag", () => {
        const plain = "tags: a\n\nP.\n\n=== formal\nclass=opinion-type\nname=a\nobject=text\n";
        const pointer = "tags: a\n\nP.\n\n=== formal\nclass=opinion-type\nname=a\nobject=an id\nobject.kind=proof-id\n";
        expect(isProofPointer(parseDescriptor(plain).formal)).to.equal(false);
        expect(isProofPointer(parseDescriptor(pointer).formal)).to.equal(true);
        expect(opinionTypeFromDescriptor(parseDescriptor(pointer)).isRepProof).to.equal(true);
        expect(opinionTypeFromDescriptor(parseDescriptor(plain)).isRepProof).to.equal(false);
        // the line is in the formal, so it changes the id
        expect(parseDescriptor(pointer).digest).to.not.equal(parseDescriptor(plain).digest);
    });

    it("marks the built-in proof-by-token as a proof pointer and the other built-ins as not", () => {
        const byId = (id: string) => BUILTIN_TYPES.find((t) => t.id === id)!;
        expect(byId(PROOF_BY_TOKEN_TYPE_ID).isRepProof).to.equal(true);
        expect(byId(PLAIN_TEXT_TYPE_ID).isRepProof).to.equal(false);
        expect(byId(REPUTATION_PROFILE_TYPE_ID).isRepProof).to.equal(false);
    });
});
