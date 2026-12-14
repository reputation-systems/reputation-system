/**
 * Tests for the Signer abstraction (src/lib/signer.ts) and the signer-aware
 * publish functions.
 *
 * Two things are proven here:
 *
 *  1. `create_opinion_with_signer` routes EVERY wallet touch-point through the
 *     injected Signer. The test runs under Node with NO `ergo` global, so any
 *     missed `ergo.*` call would throw a ReferenceError. A mock-chain-backed
 *     MockSigner drives a full build → execute and the resulting transaction is
 *     validated against the REAL compiled reputation-proof contract.
 *
 *  2. `SeedSigner` derives a deterministic address from a mnemonic and produces
 *     cryptographically valid signatures (verified offline via the Fleet Prover).
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { MockChain } from "@fleet-sdk/mock-chain";
import { compile } from "@fleet-sdk/compiler";
import {
  OutputBuilder,
  SAFE_MIN_BOX_VALUE,
  TransactionBuilder,
  RECOMMENDED_MIN_FEE_VALUE,
  Box,
  Amount,
  Party,
  ErgoAddress,
} from "@fleet-sdk/core";
import { SByte, SColl, SBool } from "@fleet-sdk/serializer";
import { blake2b256 } from "@fleet-sdk/crypto";
import { ErgoHDKey, Prover, ERGO_CHANGE_PATH, generateMnemonic } from "@fleet-sdk/wallet";
import { mnemonicToSeedSync } from "@scure/bip39";
import { HDKey } from "@scure/bip32";
import { Network } from "@fleet-sdk/core";
import * as fs from "fs";
import * as path from "path";
import { stringToBytes } from "@scure/base";
import { hexToBytes } from "$lib/utils";
import { create_opinion_with_signer } from "$lib/create_opinion";
import { PROOF_DESCRIPTION_TYPE_ID, PLAIN_TEXT_TYPE_ID } from "$lib/descriptors";
import { r6Hex, digestOf, type ContentStore } from "$lib/registers";
import { SeedSigner, UnsignedSigner, type Signer, type SignerResult } from "$lib/signer";

function uint8ArrayToHex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("hex");
}
function SString(value: string): string {
  return SColl(SByte, stringToBytes("utf8", value)).toHex();
}
function booleanToSerializer(value: boolean): string {
  return SBool(value).toHex();
}
function getR7(party: Party): string {
  const bytes = hexToBytes(party.address.ergoTree);
  if (!bytes) throw new Error("Could not get ergoTree bytes");
  return SColl(SByte, bytes).toHex();
}

// --- Compile the real contract (the script of the descriptor, without change) ---
const RP_SOURCE = fs.readFileSync(path.resolve(__dirname, "../src/lib/contracts/reputation_proof.es"), "utf-8");
const reputationProofErgoTree = compile(RP_SOURCE, { version: 1 });

/** A Signer backed by a mock-chain party — proves the seam without a browser. */
class MockSigner implements Signer {
  constructor(private chain: MockChain, private party: Party) {}
  async getChangeAddress(): Promise<string> {
    return this.party.address.toString();
  }
  async getUtxos(): Promise<any[]> {
    return this.party.utxos.toArray();
  }
  async getCurrentHeight(): Promise<number> {
    return this.chain.height;
  }
  async finalize(builtTx: any): Promise<SignerResult> {
    const ok = this.chain.execute(builtTx, { signers: [this.party] });
    if (!ok) throw new Error("mock-chain rejected transaction");
    return { kind: "submitted", txId: builtTx.id };
  }
}

describe("Signer abstraction", () => {
  let mockChain: MockChain;
  let creator: Party;
  let reputationProofContract: Party;
  // R4 is the digest of the formal of the type: no NFT and no data input.
  const typeId = PLAIN_TEXT_TYPE_ID;
  const reputationTokenId = uint8ArrayToHex(blake2b256(stringToBytes("utf8", "main-box-token")));

  beforeEach(() => {
    mockChain = new MockChain({ height: 800_000 });
    creator = mockChain.newParty("Creator");
    creator.addBalance({ nanoergs: 100_000_000n });

    reputationProofContract = mockChain.addParty(reputationProofErgoTree.toHex(), "RPContract");

    // Main reputation-proof box owned by the creator (the "profile" main box),
    // R5 points to its own reputation token (a SELF box).
    reputationProofContract.addUTxOs({
      creationHeight: mockChain.height,
      ergoTree: reputationProofErgoTree.toHex(),
      value: SAFE_MIN_BOX_VALUE,
      assets: [{ tokenId: reputationTokenId, amount: 1000n }],
      additionalRegisters: {
        R4: SColl(SByte, hexToBytes(PROOF_DESCRIPTION_TYPE_ID) ?? "").toHex(),
        R5: SColl(SByte, hexToBytes(reputationTokenId) ?? "").toHex(),
        R6: r6Hex(false, false, false),
        R7: getR7(creator),
        R8: booleanToSerializer(true),
        R9: SString(JSON.stringify({ name: "creator profile" })),
      },
    });
  });

  afterEach(() => {
    mockChain.reset();
  });

  it("routes create_opinion_with_signer entirely through the Signer and produces a valid on-chain box", async () => {
    const mainProofBox = reputationProofContract.utxos.toArray()[0] as any;
    const main_box: any = {
      box: {
        boxId: mainProofBox.boxId,
        value: mainProofBox.value.toString(),
        assets: mainProofBox.assets.map((a: any) => ({ tokenId: a.tokenId, amount: a.amount.toString() })),
        ergoTree: mainProofBox.ergoTree,
        creationHeight: mainProofBox.creationHeight,
        additionalRegisters: mainProofBox.additionalRegisters,
        index: mainProofBox.index ?? 0,
        transactionId: mainProofBox.transactionId,
      },
      box_id: mainProofBox.boxId,
      type: { id: PROOF_DESCRIPTION_TYPE_ID },
      token_id: reputationTokenId,
      token_amount: 1000,
      object_pointer: reputationTokenId,
      is_locked: false,
      polarization: true,
      content_mode: "inline",
      content_digest: null,
      content: {},
    };

    const signer = new MockSigner(mockChain, creator);
    const result = await create_opinion_with_signer(
      signer,
      "https://api.ergoplatform.com",
      10, // token_amount for the new opinion
      typeId,
      new TextEncoder().encode("skill-object-pointer"),
      true,
      { rating: "great skill", source_hash: "abc123" },
      false,
      main_box
    );

    expect(result.kind).to.equal("submitted");
    // main box (990 left) + new opinion box (10) both land at the contract.
    const boxes = reputationProofContract.utxos.toArray();
    expect(boxes.length).to.equal(2);
    const opinionBox = boxes.find((b) => b.assets[0]?.amount === 10n);
    expect(opinionBox, "opinion box with 10 reputation tokens exists").to.not.be.undefined;
    expect(opinionBox!.additionalRegisters.R4).to.equal(
      SColl(SByte, hexToBytes(typeId) ?? "").toHex()
    );
    expect(opinionBox!.additionalRegisters.R6).to.equal(r6Hex(false, false, false));
  });

  function mainBoxOf(): any {
    const b = reputationProofContract.utxos.toArray()[0] as any;
    return {
      box: {
        boxId: b.boxId,
        value: b.value.toString(),
        assets: b.assets.map((a: any) => ({ tokenId: a.tokenId, amount: a.amount.toString() })),
        ergoTree: b.ergoTree,
        creationHeight: b.creationHeight,
        additionalRegisters: b.additionalRegisters,
        index: b.index ?? 0,
        transactionId: b.transactionId,
      },
      box_id: b.boxId,
      type: { id: PROOF_DESCRIPTION_TYPE_ID },
      token_id: reputationTokenId,
      token_amount: 1000,
      object_pointer: reputationTokenId,
      is_locked: false,
      polarization: true,
      content_mode: "inline",
      content_digest: null,
      content: {},
    };
  }

  it("puts the digest in R9 and publishes the content in mode id (content too large for a box)", async () => {
    const published = new Map<string, Uint8Array>();
    const store: ContentStore = {
      async publish(bytes, digest) { published.set(digest, bytes); },
      async resolve(digest) { return published.get(digest) ?? null; },
    };
    const large = "x".repeat(5000);

    const result = await create_opinion_with_signer(
      new MockSigner(mockChain, creator),
      "https://api.ergoplatform.com",
      10, typeId, new TextEncoder().encode("large-object"), true, large, true, mainBoxOf(),
      { content_store: store }, // mode auto: 5000 bytes do not fit, so it selects mode id
    );

    expect(result.kind).to.equal("submitted");
    const opinionBox = reputationProofContract.utxos.toArray().find((b) => b.assets[0]?.amount === 10n)!;
    const digest = digestOf(stringToBytes("utf8", large));
    expect(opinionBox.additionalRegisters.R6).to.equal(r6Hex(true, false, true));
    expect(opinionBox.additionalRegisters.R9).to.equal(SColl(SByte, hexToBytes(digest) ?? new Uint8Array()).toHex());
    expect(published.has(digest)).to.be.true;
  });

  // "cafe" is both a text and a string in base 16: the caller says which one it is (issue 19).
  async function r5OfOpinionWithObject(object: Uint8Array | { hex: string }): Promise<string> {
    const result = await create_opinion_with_signer(
      new MockSigner(mockChain, creator),
      "https://api.ergoplatform.com",
      1, typeId, object, true, null, false, mainBoxOf(),
    );
    expect(result.kind).to.equal("submitted");
    return reputationProofContract.utxos.toArray().find((b) => b.assets[0]?.amount === 1n)!.additionalRegisters.R5 as string;
  }

  it("writes the bytes of an object as they are, also when they look like base 16 (issue 19)", async () => {
    const text = new TextEncoder().encode("cafe");
    expect(await r5OfOpinionWithObject(text)).to.equal(SColl(SByte, text).toHex());
  });

  it("writes an object that is marked as base 16 as the bytes of that value (issue 19)", async () => {
    expect(await r5OfOpinionWithObject({ hex: "cafe" })).to.equal(SColl(SByte, Uint8Array.from([0xca, 0xfe])).toHex());
  });

  it("refuses an object that is a plain string or a hex string that is not base 16", async () => {
    await expect(r5OfOpinionWithObject("cafe" as any)).rejects.toThrow(/Uint8Array/);
    await expect(r5OfOpinionWithObject({ hex: "zz" })).rejects.toThrow(/base 16/);
  });

  it("refuses a large content in mode auto when there is no content store", async () => {
    await expect(
      create_opinion_with_signer(
        new MockSigner(mockChain, creator),
        "https://api.ergoplatform.com",
        10, typeId, new TextEncoder().encode("large-object"), true, "x".repeat(5000), false, mainBoxOf(),
      ),
    ).rejects.toThrow(/content_store/);
  });
});

describe("SeedSigner", () => {
  // A fixed mnemonic for determinism (test-only; never used on mainnet).
  const MNEMONIC =
    "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";

  it("derives a deterministic mainnet address via standard BIP-39/BIP-32 (Nautilus-compatible)", async () => {
    const signer = new SeedSigner({ mnemonic: MNEMONIC });
    const addr1 = await signer.getChangeAddress();
    const addr2 = await signer.getChangeAddress();
    expect(addr1).to.equal(addr2); // cached + stable

    // Independently derive via the STANDARD path (@scure), which Nautilus and
    // other standard wallets use. NB: fleet's ErgoHDKey.fromMnemonic uses a
    // non-standard seed step and would derive a DIFFERENT address — that mismatch
    // is exactly the bug SeedSigner now avoids.
    const seed = mnemonicToSeedSync(MNEMONIC);
    const child = HDKey.fromMasterSeed(seed).derive(`${ERGO_CHANGE_PATH}/0`);
    const expected = ErgoAddress.fromPublicKey(child.publicKey, Network.Mainnet).toString();
    expect(addr1).to.equal(expected);
    expect(addr1.startsWith("9")).to.be.true; // mainnet P2PK

    // And it must NOT equal fleet's non-standard derivation (guards the fix).
    const wrong = (await ErgoHDKey.fromMnemonic(MNEMONIC)).derive(`${ERGO_CHANGE_PATH}/0`);
    expect(addr1).to.not.equal(wrong.address.toString());
  });

  it("signs a transaction over its own inputs (real key derivation + Prover)", async () => {
    const signer = new SeedSigner({ mnemonic: MNEMONIC });
    const addr = await signer.getChangeAddress();
    const ergoTree = ErgoAddress.fromBase58(addr).ergoTree;

    // Mint a valid P2PK box at the derived address via mock-chain, so the input
    // is well-formed for Fleet's tx builder + prover.
    const chain = new MockChain({ height: 800_000 });
    const holder = chain.addParty(ergoTree, "SeedHolder");
    holder.addUTxOs({
      creationHeight: chain.height,
      ergoTree,
      value: 100_000_000n,
      assets: [],
      additionalRegisters: {},
    });

    const built = new TransactionBuilder(chain.height + 1)
      .from(holder.utxos.toArray())
      .to(new OutputBuilder(1_000_000n, addr))
      .sendChangeTo(addr)
      .payFee(RECOMMENDED_MIN_FEE_VALUE)
      .build();

    // SeedSigner.sign performs the derivation + Prover.signTransaction. It only
    // succeeds if the derived key actually owns the input's ergoTree.
    const signed: any = await signer.sign(built);
    expect(signed.inputs.length).to.equal(1);
    expect(signed.inputs[0].spendingProof.proofBytes, "non-empty Schnorr proof").to.be.a("string").and.not.equal("");
  });

  it("UnsignedSigner returns the unsigned transaction instead of submitting", async () => {
    const signer = new UnsignedSigner({ address: "9hY16vzHmmfyVBwKeFGHvb2bMFsG94A1u7To1QGtuQ1xHHEwYS3" });
    const fakeBuilt = { toEIP12Object: () => ({ inputs: [], outputs: [] }) };
    const res = await signer.finalize(fakeBuilt as any);
    expect(res.kind).to.equal("unsigned");
    expect((res as any).transaction).to.deep.equal({ inputs: [], outputs: [] });
  });
});
