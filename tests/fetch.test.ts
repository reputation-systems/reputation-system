import { blake2b256 } from "@fleet-sdk/crypto";
import { describe, it, expect, afterEach, vi } from "vitest";
import { SColl, SByte } from "@fleet-sdk/serializer";
import { searchBoxes, fetchByOpinionId } from "$lib/fetch";
import { r6Hex, digestOf } from "$lib/registers";
import { opinionId, PLAIN_TEXT_TYPE_ID } from "$lib/descriptors";
import { objectToBytes, objectFromText, uint8ArrayToHex, serializedToRendered } from "$lib/utils";

const tokenId = "ab".repeat(32);
const content = new TextEncoder().encode("the claim");
const id = opinionId(content);
const idHex = uint8ArrayToHex(id);

function apiBox(boxId: string, r6: string, r9Hex: string) {
    return {
        boxId, value: "1000000", ergoTree: "00", creationHeight: 1, index: 0, transactionId: "cc".repeat(32),
        assets: [{ tokenId, amount: "5" }],
        additionalRegisters: {
            R4: { serializedValue: "0e20" + PLAIN_TEXT_TYPE_ID, renderedValue: PLAIN_TEXT_TYPE_ID },
            R5: { serializedValue: "0e00", renderedValue: "" },
            R6: { serializedValue: r6, renderedValue: "" },
            R8: { serializedValue: "0101", renderedValue: "true" },
            R9: { serializedValue: "0e20" + r9Hex, renderedValue: r9Hex },
        },
    };
}

/** Mocks the explorer: it keeps the bodies that were posted and answers with `items`. */
function mockExplorer(items: any[]) {
    const bodies: any[] = [];
    globalThis.fetch = vi.fn(async (_url: any, init: any) => {
        bodies.push(JSON.parse(init.body));
        return { ok: true, json: async () => ({ items }) };
    }) as any;
    return bodies;
}

const realFetch = globalThis.fetch;
afterEach(() => {
    globalThis.fetch = realFetch;
});

describe("the object of an opinion (issue 19)", () => {
    it("takes bytes as they are and a marked hex string as the bytes of that value", () => {
        expect([...objectToBytes(new TextEncoder().encode("cafe"))]).to.deep.equal([0x63, 0x61, 0x66, 0x65]);
        expect([...objectToBytes({ hex: "cafe" })]).to.deep.equal([0xca, 0xfe]);
        expect(objectToBytes(undefined).length).to.equal(0);
        expect(objectToBytes({ hex: "" }).length).to.equal(0);
    });

    it("throws on a plain string and on a string that is not base 16", () => {
        expect(() => objectToBytes("cafe" as any)).toThrow(/Uint8Array/);
        expect(() => objectToBytes({ hex: "xyz1" })).toThrow(/base 16/);
        expect(() => objectToBytes({ hex: "abc" })).toThrow(/base 16/);
    });

    it("makes the object of a form: base 16 for a proof pointer, UTF-8 for the rest", () => {
        expect(objectFromText(" ab12 ", true)).to.deep.equal({ hex: "ab12" });
        expect([...(objectFromText("ab12", false) as Uint8Array)]).to.deep.equal([0x61, 0x62, 0x31, 0x32]);
    });

    it("searchBoxes asks for R5 with the exact bytes, and does not guess for a text that looks like hex", async () => {
        const bodies = mockExplorer([]);
        for await (const _ of searchBoxes("https://x", undefined, undefined, new TextEncoder().encode("cafe"))) void _;
        for await (const _ of searchBoxes("https://x", undefined, undefined, { hex: "cafe" })) void _;
        // One search for each form of the object: the object (R5 raw) and its digest (R5 digest).
        expect(bodies.length).to.equal(4);
        expect(bodies[0].registers.R5).to.equal(serializedToRendered(SColl(SByte, new TextEncoder().encode("cafe")).toHex()));
        expect(bodies[2].registers.R5).to.equal(serializedToRendered(SColl(SByte, Uint8Array.from([0xca, 0xfe])).toHex()));
        expect(bodies[0].registers.R5).to.not.equal(bodies[2].registers.R5);
    });

    it("searchBoxes asks for the digest of the object too, and keeps each box in its own mode", async () => {
        const object = Uint8Array.from([0xca, 0xfe]);
        const digest = blake2b256(object);
        const raw = apiBox("11".repeat(32), r6Hex(false, false, false), "");
        const inDigest = apiBox("22".repeat(32), r6Hex(false, true, false), "");
        // The mock gives the same three boxes to each search. The first search is for R5 raw and keeps
        // only the box in mode raw. The second is for R5 digest and keeps the boxes in mode digest.
        const wrongInRaw = apiBox("33".repeat(32), r6Hex(false, true, false), "");
        const bodies = mockExplorer([raw, wrongInRaw, inDigest]);
        const pages: string[][] = [];
        for await (const page of searchBoxes("https://x", undefined, undefined, object)) pages.push(page.map((b) => b.boxId));
        expect(bodies[0].registers.R5).to.equal(serializedToRendered(SColl(SByte, object).toHex()));
        expect(bodies[1].registers.R5).to.equal(serializedToRendered(SColl(SByte, digest).toHex()));
        expect(pages).to.deep.equal([["11".repeat(32)], ["33".repeat(32), "22".repeat(32)]]);
    });

    it("searchBoxes rejects a plain string as the object", async () => {
        mockExplorer([]);
        await expect((async () => {
            for await (const _ of searchBoxes("https://x", undefined, undefined, "cafe" as any)) void _;
        })()).rejects.toThrow(/Uint8Array/);
    });
});

describe("fetchByOpinionId", () => {
    it("searches R9 = id for each given type and keeps only the boxes in mode id", async () => {
        const inId = apiBox("11".repeat(32), r6Hex(false, false, true), idHex);
        // same bytes in R9, but in mode inline: the content of 32 bytes, not an id
        const inline = apiBox("22".repeat(32), r6Hex(false, false, false), idHex);
        const bodies = mockExplorer([inId, inline]);

        const boxes = await fetchByOpinionId("https://x", [PLAIN_TEXT_TYPE_ID, "dd".repeat(32)], id);

        expect(bodies.length).to.equal(2);
        for (const body of bodies) {
            expect(body.registers.R9).to.equal(serializedToRendered(SColl(SByte, id).toHex()));
        }
        expect(bodies[0].registers.R4).to.equal(serializedToRendered(SColl(SByte, Uint8Array.from(Buffer.from(PLAIN_TEXT_TYPE_ID, "hex"))).toHex()));
        expect(bodies[1].registers.R4).to.not.equal(bodies[0].registers.R4);
        // one box in mode id for each type
        expect(boxes.map((b) => b.box_id)).to.deep.equal(["11".repeat(32), "11".repeat(32)]);
        expect(boxes[0].content_mode).to.equal("id");
        expect(boxes[0].content_digest).to.equal(idHex);
        expect(boxes[0].token_id).to.equal(tokenId);
        expect(boxes[0].type.name).to.equal("plain-text");
    });

    it("accepts the id as a marked hex string, and searches a type only once", async () => {
        const bodies = mockExplorer([]);
        const boxes = await fetchByOpinionId("https://x", [PLAIN_TEXT_TYPE_ID, PLAIN_TEXT_TYPE_ID], { hex: idHex });
        expect(boxes).to.deep.equal([]);
        expect(bodies.length).to.equal(1);
    });

    it("gives the digest of the content as the id that the library calculates", () => {
        expect(idHex).to.equal(digestOf(content));
    });

    it("throws if the id does not have 32 bytes, before any search", async () => {
        const spy = mockExplorer([]);
        await expect(fetchByOpinionId("https://x", [PLAIN_TEXT_TYPE_ID], new Uint8Array(31))).rejects.toThrow(/32 bytes/);
        expect(spy.length).to.equal(0);
    });
});
