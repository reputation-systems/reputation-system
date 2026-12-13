#!/usr/bin/env node
/**
 * Reputation System MCP server.
 *
 * Exposes the full operational surface of the `sigma-reputation-system` library over
 * MCP stdio, so any MCP-aware client (Claude, IDEs, agents) can read the
 * on-chain reputation graph AND publish to it. The publish logic and queries are
 * imported from the library's Node entry (`sigma-reputation-system/node`) — there is
 * no re-implementation here.
 *
 * Read tools (no wallet needed):
 *   get_contract_info   – derived contract address/hash, the ErgoTree of the descriptor + proof constants
 *   list_types          – the opinion types that the library knows (id = digest of the formal)
 *   compute_type_id     – the id (R4) of a descriptor file: the digest of its formal
 *   fetch_all_proofs  – all reputation proofs (global view)
 *   search_boxes        – search reputation-proof boxes by token/type/pointer/owner
 *   get_block_timestamp – timestamp for a block id
 *
 * Publish tools (signer from env — see mcp/lib.mjs; REP_SIGNER_MODE=seed|unsigned):
 *   create_proof      – mint a reputation proof (its reserve box)
 *   create_opinion      – create a reputation opinion of a type (R4 = digest of its formal)
 *
 * The library also exports low-level serializer helpers (hexToBytes, SString,
 * serializedToRendered, …) and `*_chained` tx builders; those are building
 * blocks for the functions above, not agent operations, so they are not exposed
 * as tools.
 *
 * Run: `npm run mcp`
 */
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema
} from '@modelcontextprotocol/sdk/types.js';

import {
  create_proof_with_signer,
  create_opinion_with_signer,
  fetchAllProofs,
  searchBoxes,
  getTimestampFromBlockId,
  ergo_tree_address,
  ergo_tree_hash,
  protocol_ergo_tree,
  typeRegistry,
  parseDescriptor,
  explorer_uri,
  PROOF_DESCRIPTION_TYPE_ID,
  PROOF_TOTAL_SUPPLY
} from 'sigma-reputation-system/node';

import { EXPLORER_API, makeSigner, fetchMainBox, describeResult } from './lib.mjs';

// searchBoxes is an async generator; collect it into an array.
async function collect(gen) {
  const all = [];
  for await (const batch of gen) all.push(...batch);
  return all;
}

// ── Tool registry ───────────────────────────────────────────────────────────

const TOOLS = [
  {
    name: 'get_contract_info',
    description: 'Return the derived reputation-proof contract address/hash, the ErgoTree that the protocol descriptor gives, the id of the type proof-description, and the configured explorer.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  },
  {
    name: 'list_types',
    description: 'List the opinion types that the library knows. The id of a type is the digest of its formal (the R4 of its boxes). A type needs no deployment.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  },
  {
    name: 'compute_type_id',
    description: 'Give the id (R4) of an opinion type from the text of its descriptor file (tags, prose and formal). Only the formal gives the id.',
    inputSchema: {
      type: 'object',
      properties: { descriptor: { type: 'string', description: 'The text of the descriptor file: a tags line, the prose, the line "=== formal" and the formal.' } },
      required: ['descriptor'],
      additionalProperties: false
    }
  },
  {
    name: 'fetch_all_proofs',
    description: 'Fetch all reputation proofs in the network (global view). Optionally filter by type ids (digests of formals).',
    inputSchema: {
      type: 'object',
      properties: {
        types: { type: 'array', items: { type: 'string' }, description: 'Optional type ids (R4) to filter by.' },
        isSelfDefined: { type: 'boolean', description: 'Optional: only the proofs that have a reserve box (R5 is the proof token id).' },
        limit: { type: 'number', description: 'Max proofs (default 50).' },
        offset: { type: 'number', description: 'Pagination offset (default 0).' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'search_boxes',
    description: 'Search reputation-proof boxes by any combination of reputation token id, type id, object pointer, lock/polarization flags, owner address, or content.',
    inputSchema: {
      type: 'object',
      properties: {
        tokenId: { type: 'string', description: 'Reputation token id to filter by.' },
        typeId: { type: 'string', description: 'Type id: the digest of the formal of the type (R4).' },
        objectHex: { type: 'string', description: 'Object (R5) as a string in base 16.' },
        objectText: { type: 'string', description: 'Object (R5) as text: its UTF-8 bytes. Give objectHex or objectText, not both.' },
        isLocked: { type: 'boolean', description: 'First Boolean of R6. The explorer cannot filter it, so the library filters the results.' },
        polarization: { type: 'boolean', description: 'Polarization flag (R8).' },
        content: { type: 'string', description: 'Content substring/JSON to match (R9).' },
        ownerAddress: { type: 'string', description: 'Owner P2PK address (base58) to filter by (R7).' },
        limit: { type: 'number', description: 'Max boxes (default 100).' },
        offset: { type: 'number', description: 'Pagination offset (default 0).' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'get_block_timestamp',
    description: 'Return the unix timestamp (ms) for a given block id.',
    inputSchema: {
      type: 'object',
      properties: { blockId: { type: 'string', description: 'Hex block id.' } },
      required: ['blockId'],
      additionalProperties: false
    }
  },
  // ── Publish tools ─────────────────────────────────────────────────────────
  {
    name: 'create_proof',
    description: 'Mint a new reputation proof (its reserve box mints the proof token). Signing is per REP_SIGNER_MODE (seed submits; unsigned returns the tx).',
    inputSchema: {
      type: 'object',
      properties: {
        totalSupply: { type: 'number', description: `Total reputation tokens to mint (default ${PROOF_TOTAL_SUPPLY}).` },
        typeId: { type: 'string', description: `Type id for the reserve box (default: proof-description, ${PROOF_DESCRIPTION_TYPE_ID}).` },
        content: { description: 'Optional description of the proof (string or JSON object).' },
        sacrificedErg: { type: 'string', description: 'Optional extra ERG (nanoErg, as string) to lock into the reserve box.' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'create_opinion',
    description: 'Create a reputation opinion of a type (R4 = digest of its formal), spending from a box of a reputation proof. Signing is per REP_SIGNER_MODE.',
    inputSchema: {
      type: 'object',
      properties: {
        mainBoxId: { type: 'string', description: 'Hex box id of the box of the proof to spend from.' },
        typeId: { type: 'string', description: 'Type id of the opinion: the digest of its formal (see list_types).' },
        objectHex: { type: 'string', description: 'The object of the opinion as a string in base 16 (for example the id of a proof).' },
        objectText: { type: 'string', description: 'The object of the opinion as text: its UTF-8 bytes. Give objectHex or objectText, not both.' },
        polarization: { type: 'boolean', description: 'Positive (true) or negative (false) opinion.' },
        content: { description: 'Opinion content (string or JSON object).' },
        isLocked: { type: 'boolean', description: 'Lock the opinion box so it cannot be updated (default true).' },
        tokenAmount: { type: 'number', description: 'Reputation tokens to allocate (default 1).' }
      },
      required: ['mainBoxId', 'typeId', 'polarization'],
      additionalProperties: false
    }
  }
];

/** The object of a tool call: explicit base 16 or explicit text. No guess. */
function objectInput(objectHex, objectText) {
  if (objectHex !== undefined && objectText !== undefined) {
    throw new Error('Give objectHex or objectText, not both.');
  }
  if (objectHex !== undefined) return { hex: objectHex };
  if (objectText !== undefined) return new TextEncoder().encode(objectText);
  return undefined;
}

const HANDLERS = {
  get_contract_info: async () => ({
    explorerUri: EXPLORER_API,
    reputationProofAddress: ergo_tree_address,
    reputationProofTemplateHash: ergo_tree_hash,
    protocolErgoTree: protocol_ergo_tree,
    proofDescriptionTypeId: PROOF_DESCRIPTION_TYPE_ID,
    proofTotalSupply: PROOF_TOTAL_SUPPLY,
    libraryExplorerDefault: explorer_uri
  }),

  list_types: async () =>
    Array.from(typeRegistry().values()).map(({ id, name, description, tags, isRepProof }) => ({ id, name, description, tags, isRepProof })),

  compute_type_id: async ({ descriptor }) => {
    const d = parseDescriptor(descriptor);
    return { id: d.digest, name: d.name, class: d.class, tags: d.tags };
  },

  fetch_all_proofs: async ({ types = [], isSelfDefined = null, limit = 50, offset = 0 } = {}) => {
    return fetchAllProofs(EXPLORER_API, isSelfDefined, types, typeRegistry(), limit, offset);
  },

  search_boxes: async (args = {}) => {
    const {
      tokenId, typeId, objectHex, objectText, isLocked, polarization, content, ownerAddress,
      limit = 100, offset = 0
    } = args;
    return collect(
      searchBoxes(
        EXPLORER_API, tokenId, typeId, objectInput(objectHex, objectText), isLocked, polarization, content, ownerAddress, limit, offset
      )
    );
  },

  get_block_timestamp: async ({ blockId }) => ({
    blockId,
    timestamp: await getTimestampFromBlockId(EXPLORER_API, blockId)
  }),

  create_proof: async ({ totalSupply, typeId, content = null, sacrificedErg } = {}) => {
    const signer = makeSigner();
    const result = await create_proof_with_signer(
      signer,
      EXPLORER_API,
      totalSupply ?? PROOF_TOTAL_SUPPLY,
      typeId ?? PROOF_DESCRIPTION_TYPE_ID,
      content,
      sacrificedErg ? BigInt(sacrificedErg) : 0n
    );
    return describeResult(result);
  },

  create_opinion: async ({ mainBoxId, typeId, objectHex, objectText, polarization, content = null, isLocked = true, tokenAmount = 1 }) => {
    const signer = makeSigner();
    const main_box = await fetchMainBox(mainBoxId);
    const result = await create_opinion_with_signer(
      signer,
      EXPLORER_API,
      tokenAmount,
      typeId,
      objectInput(objectHex, objectText),
      polarization,
      content,
      isLocked,
      main_box
    );
    return describeResult(result);
  }
};

// ── Server bootstrap ──────────────────────────────────────────────────────

const server = new Server(
  { name: 'sigma-reputation-system', version: '0.1.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args = {} } = req.params;
  const handler = HANDLERS[name];
  if (!handler) {
    return { isError: true, content: [{ type: 'text', text: `Unknown tool: ${name}` }] };
  }
  try {
    const data = await handler(args);
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  } catch (err) {
    return { isError: true, content: [{ type: 'text', text: `Error in ${name}: ${err?.message || String(err)}` }] };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
