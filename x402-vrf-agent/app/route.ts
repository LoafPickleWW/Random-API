import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    service: "x402-vrf-agent",
    description: "Provably fair randomness. Pay a fraction of a cent, trust the math.",
    endpoints: {
      info: "GET /api/vrf/info",
      random: "POST /api/vrf/random",
    },
    docs: "https://github.com/goplausible/x402-vrf-agent",
  });
}
