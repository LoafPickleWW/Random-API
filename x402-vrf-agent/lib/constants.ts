export const VRF_CONFIG = {
  serviceName: "x402-vrf-agent",
  version: "1.0.0",
  chain: "algorand:mainnet",

  // Pricing — $0.001 USDC per request (6 decimals = 1000 microunits)
  priceUsdcMicro: 1_000,

  // Algorand Randomness Beacon (referenced in proof responses)
  beaconAppId: 1615566206,

  // Limits
  maxItems: 1000, // Max items in a shuffle/pick list
  maxDiceCount: 100, // Max dice per roll
  maxCoinCount: 100, // Max coins per flip
  maxSides: 1000, // Max sides per die

  // Receiver address (same as echo service)
  receiverAddress: "X4O22L6VU7UUUB5QNHHNMGZIQMG44MF4TVMMKOLXJLAUXHUQT3JLG5CZCI",

  // Facilitator (same as echo service)
  facilitatorUrl: "https://facilitator.goplausible.xyz",

  // Algorand node
  algodServer: process.env.ALGOD_SERVER || "https://mainnet-api.4160.nodely.dev",
  algodToken: process.env.ALGOD_TOKEN || "",
  algodPort: process.env.ALGOD_PORT || "",

  // Mainnet USDC ASA ID
  usdcAsaId: 31566704,
};
