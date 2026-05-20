import { createHash } from "crypto";

/**
 * Derive deterministic random values from a block seed.
 *
 * We hash the seed with a counter to produce multiple
 * independent random values from a single block seed read.
 * SHA-256 ensures uniform distribution and collision resistance.
 */
function deriveRandom(seed: string, counter: number): bigint {
  const hash = createHash("sha256")
    .update(`${seed}:${counter}`)
    .digest("hex");
  return BigInt("0x" + hash);
}

function deriveFloat(seed: string, counter: number): number {
  const big = deriveRandom(seed, counter);
  // Take the lower 53 bits for a float between 0 and 1
  const mantissa = Number(big & BigInt(0x1fffffffffffff));
  return mantissa / 0x1fffffffffffff;
}

/**
 * Mode: number — Raw random number
 */
export function randomNumber(seed: string) {
  const raw = deriveRandom(seed, 0);
  return {
    mode: "number" as const,
    random_hex: raw.toString(16).slice(0, 32),
    random_int: Number(raw % BigInt(Number.MAX_SAFE_INTEGER)),
    random_float: parseFloat(deriveFloat(seed, 0).toFixed(8)),
  };
}

/**
 * Mode: range — Random integer between min and max (inclusive)
 */
export function randomRange(seed: string, min: number, max: number) {
  if (min >= max) throw new Error("min must be less than max");
  if (!Number.isInteger(min) || !Number.isInteger(max)) {
    throw new Error("min and max must be integers");
  }
  const raw = deriveRandom(seed, 0);
  const range = max - min + 1;
  const value = min + Number(raw % BigInt(range));
  return {
    mode: "range" as const,
    value,
    min,
    max,
  };
}

/**
 * Mode: pick — Select N random items from a list (without replacement)
 */
export function randomPick(seed: string, items: string[], count: number) {
  if (count > items.length) throw new Error("count exceeds items length");
  if (count < 1) throw new Error("count must be at least 1");

  const selected: string[] = [];
  const pool = [...items];

  for (let i = 0; i < count; i++) {
    const raw = deriveRandom(seed, i);
    const index = Number(raw % BigInt(pool.length));
    selected.push(pool[index]);
    pool.splice(index, 1); // Remove to avoid duplicates
  }

  return {
    mode: "pick" as const,
    selected,
    from_total: items.length,
    count,
  };
}

/**
 * Mode: shuffle — Fisher-Yates shuffle using VRF-derived randomness
 */
export function randomShuffle(seed: string, items: string[]) {
  const shuffled = [...items];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const raw = deriveRandom(seed, i);
    const j = Number(raw % BigInt(i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return {
    mode: "shuffle" as const,
    shuffled,
    total: items.length,
  };
}

/**
 * Mode: dice — Roll N dice with S sides
 */
export function randomDice(seed: string, count: number, sides: number) {
  if (sides < 2) throw new Error("dice must have at least 2 sides");

  const rolls: number[] = [];
  for (let i = 0; i < count; i++) {
    const raw = deriveRandom(seed, i);
    rolls.push(1 + Number(raw % BigInt(sides)));
  }

  return {
    mode: "dice" as const,
    rolls,
    total: rolls.reduce((a, b) => a + b, 0),
    count,
    sides,
  };
}

/**
 * Mode: coin — Flip N coins
 */
export function randomCoin(seed: string, count: number) {
  const flips: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = deriveRandom(seed, i);
    flips.push(raw % BigInt(2) === BigInt(0) ? "heads" : "tails");
  }

  return {
    mode: "coin" as const,
    flips,
    count,
  };
}
