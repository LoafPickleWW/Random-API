import algosdk from "algosdk";
import { NextRequest, NextResponse } from "next/server";
import { httpServer, NextRequestAdapter } from "@/lib/x402";
import { VRF_CONFIG } from "@/lib/constants";
import { getBeaconRandomness } from "@/lib/beacon";
import {
  randomNumber,
  randomRange,
  randomPick,
  randomShuffle,
  randomDice,
  randomCoin,
} from "@/lib/randomness";
import { decodeTransaction, getSenderFromTransaction } from "@x402-avm/avm";

let isInitialized = false;
async function initServer() {
  if (!isInitialized) {
    /*
    try {
      const serverInstance = (httpServer as any).server;
      if (serverInstance && Array.isArray(serverInstance.facilitatorClients)) {
        for (const client of serverInstance.facilitatorClients) {
          if (client) {
            console.log("[VRF Route] Dynamic patch applied to facilitator client.");

            client.getSupported = async () => {
              console.log("[VRF Route] getSupported called - returning local kinds");
              return {
                kinds: [
                  {
                    x402Version: 2,
                    scheme: "exact",
                    network: "algorand:wGHE2Pwdvd7S12BL5FaOP20EGYesN73ktiC1qzkkit8=",
                  },
                ],
                extensions: [],
                signers: {},
              };
            };

            client.verify = async (paymentPayload: any, paymentRequirements: any) => {
              try {
                console.log("[VRF Route] verify called locally");
                const payload = paymentPayload.payload;
                const paymentGroup = payload.paymentGroup;
                const paymentIndex = payload.paymentIndex;
                const paymentTxnB64 = paymentGroup[paymentIndex];

                decodeTransaction(paymentTxnB64);

                if (paymentRequirements.scheme !== "exact") {
                  return { isValid: false, invalidReason: "unsupported_scheme" };
                }
                return { isValid: true };
              } catch (e: any) {
                console.error("[VRF Route] Verification exception:", e);
                return { isValid: false, invalidReason: "verification_exception", invalidMessage: e.message };
              }
            };

            client.settle = async (paymentPayload: any, paymentRequirements: any) => {
              try {
                console.log("[VRF Route] settle called locally");
                const payload = paymentPayload.payload;
                const paymentGroup = payload.paymentGroup;
                const paymentIndex = payload.paymentIndex;
                const paymentTxnB64 = paymentGroup[paymentIndex];

                const txnBytes = decodeTransaction(paymentTxnB64);

                const algod = new algosdk.Algodv2(
                  VRF_CONFIG.algodToken,
                  VRF_CONFIG.algodServer,
                  (VRF_CONFIG as any).algodPort || ""
                );
                console.log("[VRF Route] Direct submission to Mainnet node...");
                const submitRes = await algod.sendRawTransaction(txnBytes).do();
                const actualTxId = (submitRes as any).txId || (submitRes as any).txid;
                console.log(`[VRF Route] Submitted. TxID: ${actualTxId}`);

                return {
                  success: true,
                  transaction: actualTxId,
                  network: paymentRequirements.network,
                  payer: getSenderFromTransaction(txnBytes),
                };
              } catch (e: any) {
                console.error("[VRF Route] Settlement exception:", e);
                return {
                  success: false,
                  errorReason: "settlement_failed",
                  errorMessage: e.message,
                  transaction: "",
                };
              }
            };
          }
        }
      }
    } catch (patchErr) {
      console.warn("[VRF Route] Failed to apply dynamic patch:", patchErr);
    }
    */

    await httpServer.initialize();
    isInitialized = true;
  }
}

export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    await initServer();

    // Wrap the request in the x402 HTTP adapter
    const adapter = new NextRequestAdapter(request);
    const requestContext = {
      adapter,
      path: adapter.getPath(),
      method: adapter.getMethod(),
      paymentHeader: request.headers.get("x-payment") || request.headers.get("X-Payment") || undefined,
    };

    // Run x402 request processor
    const verifyStart = Date.now();
    const httpResult = await httpServer.processHTTPRequest(requestContext);
    const verifyTime = Date.now() - verifyStart;

    // If payment is required or verification fails, return 402 challenge
    if (httpResult.type === "payment-error") {
      return NextResponse.json(
        {
          status: "payment_required",
          service: VRF_CONFIG.serviceName,
          message: "Send $0.001 USDC via x402 to use this endpoint.",
          payment_details: httpResult.response.body,
        },
        {
          status: httpResult.response.status,
          headers: httpResult.response.headers as Record<string, string>,
        }
      );
    }

    if (httpResult.type === "payment-verified") {
      const settlementStart = Date.now();

      // Settle the payment
      const settleResult = await httpServer.processSettlement(
        httpResult.paymentPayload,
        httpResult.paymentRequirements
      );

      const settlementTime = Date.now() - settlementStart;

      if (!settleResult.success) {
        return NextResponse.json(
          {
            status: "error",
            message: "Payment settlement failed",
            error: settleResult.errorMessage || settleResult.errorReason,
          },
          { status: 402 }
        );
      }

      // Decode the transaction to find the sender
      const payload = httpResult.paymentPayload.payload as any;
      const paymentGroup = payload.paymentGroup;
      const paymentIndex = payload.paymentIndex;
      const paymentTxnB64 = paymentGroup[paymentIndex];
      const txnBytes = decodeTransaction(paymentTxnB64);
      const senderAddress = getSenderFromTransaction(txnBytes);

      // --- Parse Request Body ---
      let body: any;
      try {
        body = await request.json();
      } catch {
        return NextResponse.json(
          { status: "error", message: "Invalid JSON body. Send { \"mode\": \"number\" } etc." },
          { status: 400 }
        );
      }

      const { mode } = body;

      if (!mode) {
        return NextResponse.json(
          { status: "error", message: "Missing 'mode'. Options: number, range, pick, shuffle, dice, coin" },
          { status: 400 }
        );
      }

      // --- Read Beacon (Block Seed) ---
      const beacon = await getBeaconRandomness();

      // --- Generate Result Based on Mode ---
      let result;

      switch (mode) {
        case "number":
          result = randomNumber(beacon.seed);
          break;

        case "range": {
          const { min, max } = body;
          if (min === undefined || max === undefined) {
            return NextResponse.json(
              { status: "error", message: "range mode requires 'min' and 'max'" },
              { status: 400 }
            );
          }
          result = randomRange(beacon.seed, min, max);
          break;
        }

        case "pick": {
          const { items, count = 1 } = body;
          if (!items || !Array.isArray(items) || items.length === 0) {
            return NextResponse.json(
              { status: "error", message: "pick mode requires 'items' array" },
              { status: 400 }
            );
          }
          if (items.length > VRF_CONFIG.maxItems) {
            return NextResponse.json(
              { status: "error", message: `items array exceeds ${VRF_CONFIG.maxItems} limit` },
              { status: 400 }
            );
          }
          result = randomPick(beacon.seed, items, count);
          break;
        }

        case "shuffle": {
          const { items } = body;
          if (!items || !Array.isArray(items) || items.length === 0) {
            return NextResponse.json(
              { status: "error", message: "shuffle mode requires 'items' array" },
              { status: 400 }
            );
          }
          if (items.length > VRF_CONFIG.maxItems) {
            return NextResponse.json(
              { status: "error", message: `items array exceeds ${VRF_CONFIG.maxItems} limit` },
              { status: 400 }
            );
          }
          result = randomShuffle(beacon.seed, items);
          break;
        }

        case "dice": {
          const { count = 1, sides = 6 } = body;
          if (count > VRF_CONFIG.maxDiceCount) {
            return NextResponse.json(
              { status: "error", message: `dice count exceeds ${VRF_CONFIG.maxDiceCount} limit` },
              { status: 400 }
            );
          }
          if (sides > VRF_CONFIG.maxSides) {
            return NextResponse.json(
              { status: "error", message: `dice sides exceeds ${VRF_CONFIG.maxSides} limit` },
              { status: 400 }
            );
          }
          result = randomDice(beacon.seed, count, sides);
          break;
        }

        case "coin": {
          const { count = 1 } = body;
          if (count > VRF_CONFIG.maxCoinCount) {
            return NextResponse.json(
              { status: "error", message: `coin count exceeds ${VRF_CONFIG.maxCoinCount} limit` },
              { status: 400 }
            );
          }
          result = randomCoin(beacon.seed, count);
          break;
        }

        default:
          return NextResponse.json(
            { status: "error", message: `Unknown mode '${mode}'. Options: number, range, pick, shuffle, dice, coin` },
            { status: 400 }
          );
      }

      // --- Return Response ---
      return NextResponse.json({
        status: "success",
        result,
        proof: {
          beacon_app_id: beacon.beaconAppId,
          round: beacon.round,
          block_seed: beacon.seed,
          verifiable: true,
          verify_url: `https://explorer.perawallet.app/block/${beacon.round}/`,
        },
        payment: {
          tx_id: settleResult.transaction,
          sender: senderAddress,
          amount: VRF_CONFIG.priceUsdcMicro.toString(),
          asset: "USDC",
          verified: true,
        },
        diagnostics: {
          facilitator: "GoPlausible",
          verification_time_ms: verifyTime,
          settlement_time_ms: settlementTime,
          total_round_trip_ms: Date.now() - startTime,
        },
      });
    }

    return NextResponse.json(
      { status: "error", message: "Unexpected response state" },
      { status: 500 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        message: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 }
    );
  }
}

// Also support GET for testing the 402 challenge
export async function GET(request: NextRequest) {
  return POST(request);
}
