import { x402ResourceServer, HTTPFacilitatorClient, x402HTTPResourceServer } from "@x402-avm/core/server";
import { registerExactAvmScheme } from "@x402-avm/avm/exact/server";
import { ALGORAND_MAINNET_CAIP2 } from "@x402-avm/avm";
import { VRF_CONFIG } from "./constants";
import { NextRequest } from "next/server";
import { Network } from "@x402-avm/core/types";

// Initialize facilitator client
const facilitatorClient = new HTTPFacilitatorClient({
  url: VRF_CONFIG.facilitatorUrl,
});

// Create and configure x402 resource server
const server = new x402ResourceServer(facilitatorClient);
registerExactAvmScheme(server, {
  networks: [ALGORAND_MAINNET_CAIP2 as Network],
});

// Define routes configuration for x402 HTTP resource server
export const routesConfig = {
  "/api/vrf/random": {
    accepts: [
      {
        scheme: "exact",
        payTo: VRF_CONFIG.receiverAddress,
        price: {
          asset: VRF_CONFIG.usdcAsaId.toString(),
          amount: VRF_CONFIG.priceUsdcMicro.toString(),
        },
        network: ALGORAND_MAINNET_CAIP2 as Network,
      },
    ],
  },
};

export const httpServer = new x402HTTPResourceServer(server, routesConfig as any);

// Framework adapter for Next.js App Router NextRequest
export class NextRequestAdapter {
  constructor(private req: NextRequest) {}

  getHeader(name: string) {
    return this.req.headers.get(name) || undefined;
  }
  getMethod() {
    return this.req.method;
  }
  getPath() {
    return this.req.nextUrl.pathname;
  }
  getUrl() {
    return this.req.url;
  }
  getAcceptHeader() {
    return this.req.headers.get("accept") || "";
  }
  getUserAgent() {
    return this.req.headers.get("user-agent") || "";
  }
  getQueryParam(name: string) {
    return this.req.nextUrl.searchParams.get(name) || undefined;
  }
}
