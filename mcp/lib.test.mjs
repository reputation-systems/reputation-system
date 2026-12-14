/**
 * Tests for the sigma-reputation-system MCP helpers (mcp/lib.mjs): signer selection
 * from env and explorer-box -> RPBox shaping. The transaction-build/sign path is
 * covered by tests/signer.test.ts.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { makeSigner, fetchMainBox } from './lib.mjs';
import { PROOF_DESCRIPTION_TYPE_ID, r6Hex } from 'sigma-reputation-system/node';

describe('makeSigner', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it('builds an UnsignedSigner by default with an address', () => {
    process.env.REP_SIGNER_MODE = 'unsigned';
    process.env.REP_ADDRESS = '9hY16vzHmmfyVBwKeFGHvb2bMFsG94A1u7To1QGtuQ1xHHEwYS3';
    expect(makeSigner().constructor.name).to.equal('UnsignedSigner');
  });

  it('builds a SeedSigner when mode=seed with a mnemonic', () => {
    process.env.REP_SIGNER_MODE = 'seed';
    process.env.REP_MNEMONIC =
      'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
    expect(makeSigner().constructor.name).to.equal('SeedSigner');
  });

  it('throws when seed mode lacks a mnemonic', () => {
    process.env.REP_SIGNER_MODE = 'seed';
    delete process.env.REP_MNEMONIC;
    expect(() => makeSigner()).to.throw(/REP_MNEMONIC/);
  });

  it('throws when unsigned mode lacks an address', () => {
    process.env.REP_SIGNER_MODE = 'unsigned';
    delete process.env.REP_ADDRESS;
    expect(() => makeSigner()).to.throw(/REP_ADDRESS/);
  });

  it('throws on an unknown signer mode', () => {
    process.env.REP_SIGNER_MODE = 'hsm';
    expect(() => makeSigner()).to.throw(/Unknown REP_SIGNER_MODE/);
  });
});

describe('fetchMainBox', () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('shapes an explorer box into the RPBox create_opinion expects', async () => {
    const boxId = 'a'.repeat(64);
    const typeId = PROOF_DESCRIPTION_TYPE_ID;
    const reputationTokenId = 'b'.repeat(64);

    globalThis.fetch = vi.fn(async (url) => {
      expect(String(url)).to.contain(`/api/v1/boxes/${boxId}`);
      return {
        ok: true,
        json: async () => ({
          boxId,
          value: '1000000',
          ergoTree: '0008cd02abcd',
          creationHeight: 800000,
          assets: [{ tokenId: reputationTokenId, amount: '1000' }],
          additionalRegisters: {
            R4: { serializedValue: '0e20' + typeId, renderedValue: typeId },
            R5: { serializedValue: '0e20' + reputationTokenId, renderedValue: reputationTokenId },
            R6: { serializedValue: r6Hex(false, false, false), renderedValue: '(false, false)' },
            R8: { serializedValue: '0101', renderedValue: 'true' }
          },
          index: 0,
          transactionId: 'c'.repeat(64)
        })
      };
    });

    const main_box = await fetchMainBox(boxId);
    expect(main_box.type.id).to.equal(typeId);
    expect(main_box.type.name).to.equal('proof-description');
    expect(main_box.token_id).to.equal(reputationTokenId);
    expect(main_box.token_amount).to.equal(1000);
    expect(main_box.box.additionalRegisters.R4).to.equal('0e20' + typeId);
    expect(main_box.is_locked).to.equal(false);
    expect(main_box.content_mode).to.equal('inline');
    expect(main_box.polarization).to.equal(true);
  });

  it('rejects a box of the old contract (R6 is a Boolean)', async () => {
    const boxId = 'a'.repeat(64);
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        boxId, value: '1', ergoTree: '00', creationHeight: 1, index: 0, transactionId: 'c'.repeat(64),
        assets: [{ tokenId: 'b'.repeat(64), amount: '1' }],
        additionalRegisters: {
          R4: { serializedValue: '0e20' + PROOF_DESCRIPTION_TYPE_ID, renderedValue: PROOF_DESCRIPTION_TYPE_ID },
          R5: { serializedValue: '0e00', renderedValue: '' },
          R6: { serializedValue: '0100', renderedValue: 'false' }
        }
      })
    }));
    await expect(fetchMainBox(boxId)).rejects.toThrow(/not a valid box/);
  });

  it('rejects a non-hex box id without hitting the network', async () => {
    globalThis.fetch = vi.fn();
    await expect(fetchMainBox('nope')).rejects.toThrow(/64-char hex/);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});
