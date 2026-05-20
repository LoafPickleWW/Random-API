import { NextResponse } from "next/server";
import { VRF_CONFIG } from "@/lib/constants";

export async function GET() {
  return NextResponse.json({
    status: "live",
    service: VRF_CONFIG.serviceName,
    chain: VRF_CONFIG.chain,
    beacon_app_id: VRF_CONFIG.beaconAppId,
    price: "0.001 USDC per request",
    accepted_tokens: ["USDC"],
    capabilities: [
      "number",
      "range",
      "pick",
      "coin",
      "dice",
      "shuffle",
    ],
    version: VRF_CONFIG.version,
    timestamp: new Date().toISOString(),
  });
}
