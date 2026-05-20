import algosdk from "algosdk";
import { createHash } from "crypto";
import { VRF_CONFIG } from "./constants";

const algodClient = new algosdk.Algodv2(
  VRF_CONFIG.algodToken,
  VRF_CONFIG.algodServer,
  (VRF_CONFIG as any).algodPort || ""
);

export interface BeaconResult {
  round: number;
  seed: string; // Hex-encoded block seed (SHA-256 hashed for determinism)
  beaconAppId: number;
}

/**
 * Read the latest block seed from the Algorand blockchain.
 *
 * The block seed is a VRF output produced by the block proposer during
 * consensus — the same VRF (co-invented by Silvio Micali) that powers
 * Algorand's proof-of-stake protocol. It is:
 *
 * - Unpredictable before the block is produced
 * - Deterministic and verifiable after the block is finalized
 * - Available for free via any Algorand node
 *
 * We hash the raw block seed with SHA-256 to produce a clean 256-bit
 * entropy source, then use that as the basis for all randomness modes.
 */
export async function getBeaconRandomness(): Promise<BeaconResult> {
  try {
    // Get current network status
    const status = await algodClient.status().do();
    const currentRound = Number(status.lastRound);

    // Fetch the block to extract the seed
    const blockResponse = await algodClient.block(currentRound).do();
    const block = blockResponse.block;
    const header = block?.header;

    // The seed field is a Uint8Array from the block header
    const rawSeed = header?.seed;

    if (!rawSeed) {
      throw new Error(`Block ${currentRound} has no seed field in header`);
    }

    // Hash the raw seed for a clean 256-bit entropy source
    const seedHex = createHash("sha256")
      .update(Buffer.from(rawSeed))
      .digest("hex");

    return {
      round: currentRound,
      seed: seedHex,
      beaconAppId: VRF_CONFIG.beaconAppId,
    };
  } catch (error) {
    throw new Error(
      `Failed to read block seed: ${error instanceof Error ? error.message : "Unknown error"}`
    );
  }
}
