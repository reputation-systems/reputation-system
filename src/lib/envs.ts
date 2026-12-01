import { compile } from "@fleet-sdk/compiler";
import { ErgoAddress, Network } from "@fleet-sdk/core";
import { sha256, hex } from "@fleet-sdk/crypto";

// --- Explorer Configuration ---
export const explorer_uri = "https://api.ergoplatform.com";
export const min_erg_value = "1000000"; // 0.001 ERG

// --- Reputation Proof ---
// This is the main contract for creating comments, replies, etc.
// The script is the one at the end of the descriptor `descriptors/ergo-reputation-proof.descriptor`,
// without change. It has no placeholder, so its ErgoTree does not depend on any other script.
import REPUTATION_PROOF_SCRIPT from './contracts/reputation_proof.es';

// Compile the Reputation Proof contract (@fleet-sdk/compiler, option version 1)
const reputationProofErgoTree = compile(REPUTATION_PROOF_SCRIPT, { version: 1 });

// Derive the P2S address and the template hash
const reputationProofAddress = ErgoAddress.fromErgoTree(reputationProofErgoTree.toHex(), Network.Mainnet).toString();
const reputationProofHash = hex.encode(sha256(reputationProofErgoTree.template));

// Export constants for the Reputation Proof contract
export const ergo_tree_address = reputationProofAddress;
export const ergo_tree_hash = reputationProofHash;
export const ergo_tree = reputationProofErgoTree.toHex();

// The type of the reserve box (profile) is `reputation-profile`: see `REPUTATION_PROFILE_TYPE_ID` in ./descriptors
export const PROFILE_TOTAL_SUPPLY = 99999999;
