import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { MockChain } from "@fleet-sdk/mock-chain";
import { compile } from "@fleet-sdk/compiler";
import {
  OutputBuilder,
  SAFE_MIN_BOX_VALUE,
  RECOMMENDED_MIN_FEE_VALUE,
  TransactionBuilder,
  Box,
  Amount,
  Party,
  SConstant,
} from "@fleet-sdk/core";
import { SByte, SColl, SBool, SPair } from "@fleet-sdk/serializer";
import { blake2b256 } from "@fleet-sdk/crypto";
import * as fs from "fs";
import * as path from "path";
import { stringToBytes } from "@scure/base";
import { hexToBytes } from "$lib/utils";
import { PROOF_DESCRIPTION_TYPE_ID, protocol_ergo_tree, protocol_id, reputation_proof_descriptor } from "$lib/descriptors";

// --- Auxiliary Serialization Functions (similar to utils.ts) ---

function SString(value: string): string {
    return SColl(SByte, stringToBytes('utf8', value)).toHex();
}

function booleanToSerializer(value: boolean): string {
    return SBool(value).toHex();
}

function uint8ArrayToHex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("hex");
}

// --- Contract Loading and Compilation ---

const REPUTATION_PROOF_SOURCE = fs.readFileSync(path.resolve(__dirname, "../src/lib/contracts/reputation_proof.es"), "utf-8");
const reputationProofErgoTree = compile(REPUTATION_PROOF_SOURCE, { version: 1 });

// R6: (locked, (object_digest, content_digest))
function r6(locked: boolean, id: boolean, objectDigest = false): string {
    return SConstant(SPair(SBool(locked), SPair(SBool(objectDigest), SBool(id))));
}

describe("Reputation Proof Contract Tests", () => {
  let mockChain: MockChain;
  let creator: Party;
  
  let reputationProofContract: Party;
  // R4 is the digest of the formal of a type: no NFT, no data input.
  const typeId = PROOF_DESCRIPTION_TYPE_ID;

  // Generate unique 64-char hex token IDs to avoid encoding issues
  function generateTokenId(seed: string): string {
    const hash = blake2b256(stringToBytes('utf8', seed));
    return uint8ArrayToHex(hash);
  }

  function getCorrectR7(party: Party): string {
    const ergoTreeBytes = hexToBytes(party.address.ergoTree);
    if (!ergoTreeBytes) throw new Error("Could not get ergoTree bytes");
    return SColl(SByte, ergoTreeBytes).toHex();
  }

  afterEach(() => {
    mockChain.reset();
  });

  beforeEach(() => {
    mockChain = new MockChain({ height: 800_000 });

    creator = mockChain.newParty("Creator");
    creator.addBalance({ nanoergs: 10_000_000n });

    reputationProofContract = mockChain.addParty(reputationProofErgoTree.toHex(), "ReputationProofContract");
  });

  it("should create a new reputation proof successfully", () => {
    const currentHeight = mockChain.height;
    const totalSupply = 1000;
    const objectPointer = "https://ergoplatform.org";

    const newProofOutput = new OutputBuilder(
      SAFE_MIN_BOX_VALUE,
      reputationProofContract.address
    )
    .mintToken({
        amount: totalSupply.toString(),
        name: "Reputation Proof Token Test",
    })
    .setAdditionalRegisters({
        R4: SColl(SByte, hexToBytes(typeId) ?? "").toHex(),
        R5: SString(objectPointer),
        R6: r6(false, false),
        R7: getCorrectR7(creator),
        R8: booleanToSerializer(true),
        R9: SString(JSON.stringify({ message: "Initial creation" }))
    });

    const tx = new TransactionBuilder(currentHeight)
      .from(creator.utxos)
      .to(newProofOutput)
      .sendChangeTo(creator.address)
      .payFee(RECOMMENDED_MIN_FEE_VALUE)
      .build();
    
    const executionResult = mockChain.execute(tx, { signers: [creator] });
    expect(executionResult).to.be.true;
    
    expect(reputationProofContract.utxos.length).to.equal(1);
    const createdBox = reputationProofContract.utxos.toArray()[0];
    const mintedTokenId = createdBox.assets[0].tokenId;
    
    expect(mintedTokenId).to.equal(tx.inputs[0].boxId);
    expect(createdBox.assets[0].amount).to.equal(BigInt(totalSupply));
    expect(createdBox.additionalRegisters.R4).to.equal(SColl(SByte, hexToBytes(typeId) ?? "").toHex());
    expect(createdBox.additionalRegisters.R5).to.equal(SString(objectPointer));
    expect(createdBox.additionalRegisters.R8).to.equal(booleanToSerializer(true));
  });

  it("should update an existing reputation proof by splitting it", () => {
    const initialTotalSupply = 1000;
    const initialObjectPointer = "https://github.com/ergoplatform";
    const initialProofTokenId = generateTokenId("proof-a");

    const r7 = getCorrectR7(creator);

    reputationProofContract.addUTxOs({
      creationHeight: mockChain.height,
      ergoTree: reputationProofErgoTree.toHex(),
      value: SAFE_MIN_BOX_VALUE,
      assets: [{ tokenId: initialProofTokenId, amount: BigInt(initialTotalSupply) }],
      additionalRegisters: {
        R4: SColl(SByte, hexToBytes(typeId) ?? "").toHex(),
        R5: SString(initialObjectPointer),
        R6: r6(false, false),
        R7: r7,
        R8: booleanToSerializer(true),
        R9: SString(JSON.stringify({ comment: "Original comment" }))
      }
    });
    const proofToSpend = reputationProofContract.utxos.toArray()[0];

    const updatedAmount = 200;
    const changeAmount = initialTotalSupply - updatedAmount;
    const updatedObjectPointer = "https://google.io";
    const updatedPolarization = false;

    const updatedProofOutput = new OutputBuilder(SAFE_MIN_BOX_VALUE, reputationProofContract.address)
      .addTokens([{ tokenId: initialProofTokenId, amount: updatedAmount.toString() }])
      .setAdditionalRegisters({
        R4: SColl(SByte, hexToBytes(typeId) ?? "").toHex(),
        R5: SString(updatedObjectPointer),
        R6: r6(false, false),
        R7: r7,
        R8: booleanToSerializer(updatedPolarization),
        R9: SString(JSON.stringify({ message: "This is an updated proof." }))
      });

    const changeProofOutput = new OutputBuilder(SAFE_MIN_BOX_VALUE, reputationProofContract.address)
      .addTokens([{ tokenId: initialProofTokenId, amount: changeAmount.toString() }])
      .setAdditionalRegisters(proofToSpend.additionalRegisters);
    
    const tx = new TransactionBuilder(mockChain.height)
      .from([proofToSpend, ...creator.utxos.toArray()])
      .to([updatedProofOutput, changeProofOutput])
      .sendChangeTo(creator.address)
      .payFee(RECOMMENDED_MIN_FEE_VALUE)
      .build();

    const executionResult = mockChain.execute(tx, { signers: [creator] });
    expect(executionResult).to.be.true;

    expect(reputationProofContract.utxos.length).to.equal(2);

    const updatedBox = reputationProofContract.utxos.toArray().find(box => box.assets[0].amount === BigInt(updatedAmount));
    expect(updatedBox).to.not.be.undefined;
    expect(updatedBox?.additionalRegisters.R5).to.equal(SString(updatedObjectPointer));
    expect(updatedBox?.additionalRegisters.R8).to.equal(booleanToSerializer(updatedPolarization));

    const changeBox = reputationProofContract.utxos.toArray().find(box => box.assets[0].amount === BigInt(changeAmount));
    expect(changeBox).to.not.be.undefined;
    expect(changeBox?.additionalRegisters.R5).to.equal(SString(initialObjectPointer));
    expect(changeBox?.additionalRegisters).to.deep.equal(proofToSpend.additionalRegisters);
  });

  it("should fail to update if the transaction is not signed by the owner", () => {
    const initialTotalSupply = 1000;
    const initialProofTokenId = generateTokenId("proof-b");
    
    const r7 = getCorrectR7(creator);

    reputationProofContract.addUTxOs({
      creationHeight: mockChain.height,
      ergoTree: reputationProofErgoTree.toHex(),
      value: SAFE_MIN_BOX_VALUE,
      assets: [{ tokenId: initialProofTokenId, amount: BigInt(initialTotalSupply) }],
      additionalRegisters: {
        R4: SColl(SByte, hexToBytes(typeId) ?? "").toHex(),
        R5: SString("some-pointer"),
        R6: r6(false, false),
        R7: r7,
        R8: booleanToSerializer(true),
        R9: SString("{}")
      }
    });
    const proofToSpend = reputationProofContract.utxos.toArray()[0];

    const attacker = mockChain.newParty("Attacker");
    attacker.addBalance({ nanoergs: 10_000_000n });

    const updatedOutput = new OutputBuilder(SAFE_MIN_BOX_VALUE, reputationProofContract.address)
      .addTokens([{ tokenId: initialProofTokenId, amount: BigInt(initialTotalSupply) }])
      .setAdditionalRegisters({ ...proofToSpend.additionalRegisters, R5: SString("hacked-pointer") });
      
    const tx = new TransactionBuilder(mockChain.height)
      .from([proofToSpend, ...attacker.utxos.toArray()])
      .to(updatedOutput)
      .sendChangeTo(attacker.address)
      .payFee(RECOMMENDED_MIN_FEE_VALUE)
      .build();

    const executionResult = mockChain.execute(tx, { signers: [attacker], throw: false });
    expect(executionResult).to.be.false;
    
    expect(reputationProofContract.utxos.length).to.equal(1);
    expect(reputationProofContract.utxos.toArray()[0].additionalRegisters.R5).to.equal(SString("some-pointer"));
  });

  it("should allow anyone to add ERGs to a proof box (top-up for demurrage)", () => {
    const initialTotalSupply = 1000;
    const initialProofTokenId = generateTokenId("proof-c");

    const r7 = getCorrectR7(creator); 

    reputationProofContract.addUTxOs({
      creationHeight: mockChain.height,
      ergoTree: reputationProofErgoTree.toHex(),
      value: SAFE_MIN_BOX_VALUE,
      assets: [{ tokenId: initialProofTokenId, amount: BigInt(initialTotalSupply) }],
      additionalRegisters: {
        R4: SColl(SByte, hexToBytes(typeId) ?? "").toHex(),
        R5: SString("demurrage-test"),
        R6: r6(false, false),
        R7: r7,
        R8: booleanToSerializer(true),
        R9: SString("{}")
      }
    });
    const proofToSpend = reputationProofContract.utxos.toArray()[0];
    
    const goodSamaritan = mockChain.newParty("GoodSamaritan");
    const topUpAmount = 1_000_000n;
    goodSamaritan.addBalance({ nanoergs: topUpAmount + RECOMMENDED_MIN_FEE_VALUE });

    const toppedUpOutput = new OutputBuilder(proofToSpend.value + topUpAmount, reputationProofContract.address)
      .addTokens(proofToSpend.assets)
      .setAdditionalRegisters(proofToSpend.additionalRegisters);
    
    const tx = new TransactionBuilder(mockChain.height)
      .from([proofToSpend, ...goodSamaritan.utxos.toArray()])
      .to(toppedUpOutput)
      .sendChangeTo(goodSamaritan.address)
      .payFee(RECOMMENDED_MIN_FEE_VALUE)
      .build();

    const executionResult = mockChain.execute(tx, { signers: [goodSamaritan] });
    expect(executionResult).to.be.true;

    expect(reputationProofContract.utxos.length).to.equal(1);
    const newBox = reputationProofContract.utxos.toArray()[0];
    expect(newBox.value).to.equal(proofToSpend.value + topUpAmount);
    expect(newBox.additionalRegisters).to.deep.equal(proofToSpend.additionalRegisters);
  });

  it("should update multiple proof boxes of the same token in one transaction", () => {
    const initialTotalSupply = 1000;
    const proofTokenId = generateTokenId("proof-d");
    
    const r7 = getCorrectR7(creator); 
    
    const commonRegisters = {
        R4: SColl(SByte, hexToBytes(typeId) ?? "").toHex(),
        R6: r6(false, false),
        R7: r7,
        R9: SString("{}")
    };

    reputationProofContract.addUTxOs({
      creationHeight: mockChain.height,
      ergoTree: reputationProofErgoTree.toHex(), 
      value: SAFE_MIN_BOX_VALUE,
      assets: [{ tokenId: proofTokenId, amount: 600n }],
      additionalRegisters: { ...commonRegisters, R5: SString("pointer-A"), R8: booleanToSerializer(true) }
    });
    
    reputationProofContract.addUTxOs({
      creationHeight: mockChain.height,
      ergoTree: reputationProofErgoTree.toHex(),
      value: SAFE_MIN_BOX_VALUE,
      assets: [{ tokenId: proofTokenId, amount: 400n }],
      additionalRegisters: { ...commonRegisters, R5: SString("pointer-B"), R8: booleanToSerializer(true) }
    });

    const [proofToSpend1, proofToSpend2] = reputationProofContract.utxos.toArray();

    const newPointer = "consolidated-pointer";
    const newPolarization = false;

    const consolidatedOutput = new OutputBuilder(SAFE_MIN_BOX_VALUE * 2n, reputationProofContract.address)
      .addTokens([{ tokenId: proofTokenId, amount: BigInt(initialTotalSupply) }])
      .setAdditionalRegisters({
        ...commonRegisters,
        R5: SString(newPointer),
        R8: booleanToSerializer(newPolarization)
      });
      
    const tx = new TransactionBuilder(mockChain.height)
      .from([proofToSpend1, proofToSpend2, ...creator.utxos.toArray()])
      .to(consolidatedOutput)
      .sendChangeTo(creator.address)
      .payFee(RECOMMENDED_MIN_FEE_VALUE)
      .build();

    const executionResult = mockChain.execute(tx, { signers: [creator] });
    expect(executionResult).to.be.true;

    expect(reputationProofContract.utxos.length).to.equal(1);
    const consolidatedBox = reputationProofContract.utxos.toArray()[0];
    expect(consolidatedBox.assets[0].amount).to.equal(BigInt(initialTotalSupply));
    expect(consolidatedBox.additionalRegisters.R5).to.equal(SString(newPointer));
    expect(consolidatedBox.additionalRegisters.R8).to.equal(booleanToSerializer(newPolarization));
  });

  it("should fail if creator tries to withdraw secondary tokens to their own address", () => {
    const initialTotalSupply = 1000;
    const initialProofTokenId = generateTokenId("proof-e");
    const secondaryTokenId = generateTokenId("secondary-e");
    const secondaryTokenAmount = 500n;
    
    const r7 = getCorrectR7(creator);

    reputationProofContract.addUTxOs({
      creationHeight: mockChain.height,
      ergoTree: reputationProofErgoTree.toHex(),
      value: SAFE_MIN_BOX_VALUE,
      assets: [
        { tokenId: initialProofTokenId, amount: BigInt(initialTotalSupply) },
        { tokenId: secondaryTokenId, amount: secondaryTokenAmount }
      ],
      additionalRegisters: {
        R4: SColl(SByte, hexToBytes(typeId) ?? "").toHex(),
        R5: SString("some-pointer"),
        R6: r6(false, false),
        R7: r7,
        R8: booleanToSerializer(true),
        R9: SString("{}")
      }
    });
    const proofToSpend = reputationProofContract.utxos.toArray()[0];

    const withdrawOutput = new OutputBuilder(SAFE_MIN_BOX_VALUE, creator.address)
      .addTokens([
        { tokenId: initialProofTokenId, amount: BigInt(initialTotalSupply) },
        { tokenId: secondaryTokenId, amount: secondaryTokenAmount }
      ])
      .setAdditionalRegisters(proofToSpend.additionalRegisters);

    const tx = new TransactionBuilder(mockChain.height)
      .from([proofToSpend, ...creator.utxos.toArray()])
      .to(withdrawOutput)
      .sendChangeTo(creator.address)
      .payFee(RECOMMENDED_MIN_FEE_VALUE)
      .build();

    const executionResult = mockChain.execute(tx, { signers: [creator], throw: false });
    expect(executionResult).to.be.false;
    
    expect(reputationProofContract.utxos.length).to.equal(1);
    expect(reputationProofContract.utxos.toArray()[0].assets).to.deep.equal([
      { tokenId: initialProofTokenId, amount: BigInt(initialTotalSupply) },
      { tokenId: secondaryTokenId, amount: secondaryTokenAmount }
    ]);
    expect(reputationProofContract.utxos.toArray()[0].additionalRegisters.R5).to.equal(SString("some-pointer"));
  });

  it("should fail if creator tries to reduce the number of secondary tokens", () => {
    const initialTotalSupply = 1000;
    const initialProofTokenId = generateTokenId("proof-f");
    const secondaryTokenId = generateTokenId("secondary-f");
    const secondaryTokenAmount = 500n;
    
    const r7 = getCorrectR7(creator);

    reputationProofContract.addUTxOs({
      creationHeight: mockChain.height,
      ergoTree: reputationProofErgoTree.toHex(),
      value: SAFE_MIN_BOX_VALUE,
      assets: [
        { tokenId: initialProofTokenId, amount: BigInt(initialTotalSupply) },
        { tokenId: secondaryTokenId, amount: secondaryTokenAmount }
      ],
      additionalRegisters: {
        R4: SColl(SByte, hexToBytes(typeId) ?? "").toHex(),
        R5: SString("some-pointer"),
        R6: r6(false, false),
        R7: r7,
        R8: booleanToSerializer(true),
        R9: SString("{}")
      }
    });
    const proofToSpend = reputationProofContract.utxos.toArray()[0];

    const reducedSecondaryAmount = 300n;
    const reducedOutput = new OutputBuilder(SAFE_MIN_BOX_VALUE, reputationProofContract.address)
      .addTokens([
        { tokenId: initialProofTokenId, amount: BigInt(initialTotalSupply) },
        { tokenId: secondaryTokenId, amount: reducedSecondaryAmount }
      ])
      .setAdditionalRegisters(proofToSpend.additionalRegisters);

    const tx = new TransactionBuilder(mockChain.height)
      .from([proofToSpend, ...creator.utxos.toArray()])
      .to(reducedOutput)
      .sendChangeTo(creator.address)
      .payFee(RECOMMENDED_MIN_FEE_VALUE)
      .build();

    const executionResult = mockChain.execute(tx, { signers: [creator], throw: false });
    expect(executionResult).to.be.false;
    
    expect(reputationProofContract.utxos.length).to.equal(1);
    expect(reputationProofContract.utxos.toArray()[0].assets).to.deep.equal([
      { tokenId: initialProofTokenId, amount: BigInt(initialTotalSupply) },
      { tokenId: secondaryTokenId, amount: secondaryTokenAmount }
    ]);
    expect(reputationProofContract.utxos.toArray()[0].additionalRegisters.R5).to.equal(SString("some-pointer"));
  });

  it("should split a high-value proof box, moving one token while preserving the original's value", () => {
    const initialTotalSupply = 100_000_000n;
    const initialValue = 5_000_000n; // Valor superior al mínimo
    const proofTokenId = generateTokenId("proof-high-value-split");

    const r7 = getCorrectR7(creator);

    reputationProofContract.addUTxOs({
      creationHeight: mockChain.height,
      ergoTree: reputationProofErgoTree.toHex(),
      value: initialValue,
      assets: [{ tokenId: proofTokenId, amount: initialTotalSupply }],
      additionalRegisters: {
        R4: SColl(SByte, hexToBytes(typeId) ?? "").toHex(),
        R5: SString("high-value-box"),
        R6: r6(false, false),
        R7: r7,
        R8: booleanToSerializer(true),
        R9: SString(JSON.stringify({ note: "Initial high value box" }))
      }
    });
    const proofToSpend = reputationProofContract.utxos.toArray()[0];
    expect(proofToSpend.value).to.equal(initialValue);
    expect(reputationProofContract.utxos.length).to.equal(1);

    const amountToMove = 1n;
    const amountRemaining = initialTotalSupply - amountToMove;

    const newBoxOutput = new OutputBuilder(SAFE_MIN_BOX_VALUE, reputationProofContract.address)
      .addTokens([{ tokenId: proofTokenId, amount: amountToMove.toString() }])
      .setAdditionalRegisters({
        ...proofToSpend.additionalRegisters,
        R5: SString("high-value-box-split-1")
      });

    const recreatedBoxOutput = new OutputBuilder(initialValue, reputationProofContract.address)
      .addTokens([{ tokenId: proofTokenId, amount: amountRemaining.toString() }])
      .setAdditionalRegisters({
        ...proofToSpend.additionalRegisters,
        R5: SString("high-value-box-recreated")
      });
      
    const tx = new TransactionBuilder(mockChain.height)
      .from([proofToSpend, ...creator.utxos.toArray()])
      .to([newBoxOutput, recreatedBoxOutput])
      .sendChangeTo(creator.address)
      .payFee(RECOMMENDED_MIN_FEE_VALUE)
      .build();

    const executionResult = mockChain.execute(tx, { signers: [creator] });
    expect(executionResult).to.be.true;

    expect(reputationProofContract.utxos.length).to.equal(2);

    const newSmallBox = reputationProofContract.utxos.toArray().find(box => box.assets[0].amount === amountToMove);
    const recreatedHighValueBox = reputationProofContract.utxos.toArray().find(box => box.assets[0].amount === amountRemaining);

    expect(newSmallBox).to.not.be.undefined;
    expect(newSmallBox?.value).to.equal(SAFE_MIN_BOX_VALUE);
    expect(newSmallBox?.assets[0].amount).to.equal(amountToMove);

    expect(recreatedHighValueBox).to.not.be.undefined;
    expect(recreatedHighValueBox?.value).to.equal(initialValue);
    expect(recreatedHighValueBox?.assets[0].amount).to.equal(amountRemaining);
  });


  it("compiles to the ErgoTree that the descriptor of the protocol gives", () => {
    expect(reputationProofErgoTree.toHex()).to.equal(protocol_ergo_tree);
  });

  it("gives the id of the protocol: the hash type and the digest of its formal", () => {
    expect(protocol_id).to.match(/^[0-9a-f]{64}:[0-9a-f]{64}$/);
    expect(protocol_id.split(":")[1]).to.equal(reputation_proof_descriptor.digest);
  });

  describe("locked boxes and modes (R6 = (locked, (object_digest, content_digest)))", () => {
    const content = SColl(SByte, stringToBytes("utf8", "the content")).toHex();

    function addLockedBox(tokenId: string, polarity: boolean, locked: boolean, id = false, objectDigest = false) {
      reputationProofContract.addUTxOs({
        creationHeight: mockChain.height,
        ergoTree: reputationProofErgoTree.toHex(),
        value: SAFE_MIN_BOX_VALUE,
        assets: [{ tokenId, amount: 100n }],
        additionalRegisters: {
          R4: SColl(SByte, hexToBytes(typeId) ?? "").toHex(),
          R5: SString("object"),
          R6: r6(locked, id, objectDigest),
          R7: getCorrectR7(creator),
          R8: booleanToSerializer(polarity),
          R9: content,
        },
      });
      return reputationProofContract.utxos.toArray()[0];
    }

    function spend(box: Box<Amount>, outputs: OutputBuilder[]) {
      const tx = new TransactionBuilder(mockChain.height)
        .from([box, ...creator.utxos.toArray()])
        .to(outputs)
        .sendChangeTo(creator.address)
        .payFee(RECOMMENDED_MIN_FEE_VALUE)
        .build();
      return mockChain.execute(tx, { signers: [creator], throw: false });
    }

    it("lets the owner spend an unlocked box and change its polarity and mode", () => {
      const tokenId = generateTokenId("unlocked");
      const box = addLockedBox(tokenId, true, false);
      const out = new OutputBuilder(SAFE_MIN_BOX_VALUE, reputationProofContract.address)
        .addTokens([{ tokenId, amount: 100n }])
        .setAdditionalRegisters({
          ...box.additionalRegisters,
          R6: r6(true, true),
          R8: booleanToSerializer(false),
        });
      expect(spend(box, [out])).to.be.true;
    });

    it("lets the owner keep a locked box when the output is a replica with more tokens", () => {
      const tokenId = generateTokenId("locked-ok");
      const box = addLockedBox(tokenId, true, true);
      const out = new OutputBuilder(SAFE_MIN_BOX_VALUE, reputationProofContract.address)
        .addTokens([{ tokenId, amount: 100n }])
        .setAdditionalRegisters(box.additionalRegisters);
      expect(spend(box, [out])).to.be.true;
    });

    it("does not let the owner change the polarity of a locked box", () => {
      const tokenId = generateTokenId("locked-polarity");
      const box = addLockedBox(tokenId, false, true);
      const out = new OutputBuilder(SAFE_MIN_BOX_VALUE, reputationProofContract.address)
        .addTokens([{ tokenId, amount: 100n }])
        .setAdditionalRegisters({ ...box.additionalRegisters, R8: booleanToSerializer(true) });
      expect(spend(box, [out])).to.be.false;
    });

    it("does not let the owner unlock a box", () => {
      const tokenId = generateTokenId("locked-unlock");
      const box = addLockedBox(tokenId, true, true);
      const out = new OutputBuilder(SAFE_MIN_BOX_VALUE, reputationProofContract.address)
        .addTokens([{ tokenId, amount: 100n }])
        .setAdditionalRegisters({ ...box.additionalRegisters, R6: r6(false, false) });
      expect(spend(box, [out])).to.be.false;
    });

    it("does not let the owner change the mode of a locked box", () => {
      const tokenId = generateTokenId("locked-mode");
      const box = addLockedBox(tokenId, true, true, false);
      const out = new OutputBuilder(SAFE_MIN_BOX_VALUE, reputationProofContract.address)
        .addTokens([{ tokenId, amount: 100n }])
        .setAdditionalRegisters({ ...box.additionalRegisters, R6: r6(true, true) });
      expect(spend(box, [out])).to.be.false;
    });

    it("does not let the owner change the content of a locked box", () => {
      const tokenId = generateTokenId("locked-content");
      const box = addLockedBox(tokenId, true, true);
      const out = new OutputBuilder(SAFE_MIN_BOX_VALUE, reputationProofContract.address)
        .addTokens([{ tokenId, amount: 100n }])
        .setAdditionalRegisters({ ...box.additionalRegisters, R9: SString("another content") });
      expect(spend(box, [out])).to.be.false;
    });

    it("keeps the mode of R5 of a locked box: the owner cannot change an object into its digest", () => {
      const tokenId = generateTokenId("locked-object-mode");
      const box = addLockedBox(tokenId, true, true, false, false);
      const out = (r6value: string) =>
        new OutputBuilder(SAFE_MIN_BOX_VALUE, reputationProofContract.address)
          .addTokens([{ tokenId, amount: 100n }])
          .setAdditionalRegisters({ ...box.additionalRegisters, R6: r6value });
      expect(spend(box, [out(r6(true, false, true))])).to.be.false; // object_digest changes
      expect(spend(box, [out(r6(true, false, false))])).to.be.true; // the same R6
    });

    it("lets the owner of an unlocked box in mode digest change R5 and its mode", () => {
      const tokenId = generateTokenId("unlocked-object-digest");
      const box = addLockedBox(tokenId, true, false, false, true);
      const out = new OutputBuilder(SAFE_MIN_BOX_VALUE, reputationProofContract.address)
        .addTokens([{ tokenId, amount: 100n }])
        .setAdditionalRegisters({ ...box.additionalRegisters, R5: SString("another"), R6: r6(false, false, false) });
      expect(spend(box, [out])).to.be.true;
    });

    it("keeps the digest of the content of a locked box in mode id", () => {
      const tokenId = generateTokenId("mode-id");
      const digest = blake2b256(stringToBytes("utf8", "a large content"));
      const box = addLockedBox(tokenId, true, true, true);
      // The test box holds a short R9; the rule is the same: the output must be a replica.
      const replica = new OutputBuilder(SAFE_MIN_BOX_VALUE, reputationProofContract.address)
        .addTokens([{ tokenId, amount: 100n }])
        .setAdditionalRegisters(box.additionalRegisters);
      const other = new OutputBuilder(SAFE_MIN_BOX_VALUE, reputationProofContract.address)
        .addTokens([{ tokenId, amount: 100n }])
        .setAdditionalRegisters({ ...box.additionalRegisters, R9: SColl(SByte, digest).toHex() });
      expect(spend(box, [other])).to.be.false;
      expect(spend(box, [replica])).to.be.true;
    });
  });
});
