// PINs on the server (spec 09-01): kept only as a scrypt hash with a salt per PIN and the pepper,
// a secret file in the data folder outside the repository and backups. Losing the pepper breaks
// every PIN, with no recovery, so the server refuses to start rather than make a new one.
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** scrypt's recommended cost for interactive logins; stored with each hash, so it can be raised. */
export const COST = Object.freeze({ N: 16384, r: 8, p: 1 });
const PEPPER_BYTES = 32;
const KEY_BYTES = 32;

/**
 * scrypt of the PIN mixed with the pepper.
 * @param {string} pin @param {Buffer} salt @param {Buffer} pepper @param {{ N: number, r: number, p: number }} cost
 * @returns {Promise<Buffer>}
 */
function derive(pin, salt, pepper, { N, r, p }) {
  const peppered = createHmac("sha256", pepper).update(pin).digest();
  return new Promise((resolve, reject) =>
    scrypt(peppered, salt, KEY_BYTES, { N, r, p, maxmem: 256 * N * r }, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
}

/**
 * The stored form of a PIN: `scrypt$N$r$p$salt$hash`.
 * @param {string} pin @param {Buffer} pepper @param {{ N: number, r: number, p: number }} [cost]
 */
export async function hashPin(pin, pepper, cost = COST) {
  const salt = randomBytes(16);
  const key = await derive(pin, salt, pepper, cost);
  return [
    "scrypt",
    cost.N,
    cost.r,
    cost.p,
    salt.toString("base64url"),
    key.toString("base64url"),
  ].join("$");
}

/**
 * Whether the PIN matches its stored form. Anything that is not one is no match.
 * @param {string} pin @param {string} stored @param {Buffer} pepper
 */
export async function checkPin(pin, stored, pepper) {
  const parts = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([\w-]+)\$([\w-]+)$/.exec(stored);
  if (!parts) return false;
  const [N, r, p] = parts.slice(1, 4).map(Number);
  const want = Buffer.from(parts[5], "base64url");
  const key = await derive(pin, Buffer.from(parts[4], "base64url"), pepper, { N, r, p });
  return key.length === want.length && timingSafeEqual(key, want);
}

/**
 * The pepper in the data folder: made once, mode 600, and never written over. Missing while the
 * database holds PINs, it is lost: throw rather than make a new one.
 * @param {string} folder @param {boolean} hasPins
 */
export function loadPepper(folder, hasPins) {
  const file = join(folder, "pepper");
  const read = () => {
    const pepper = readFileSync(file);
    if (pepper.length !== PEPPER_BYTES) throw new Error(`the pepper in ${file} is damaged`);
    return pepper;
  };
  try {
    return read();
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code !== "ENOENT") throw error;
  }
  if (hasPins) {
    throw new Error(
      `the pepper is missing from ${folder} but the database holds PINs: restore it; a new one would break every PIN`,
    );
  }
  try {
    writeFileSync(file, randomBytes(PEPPER_BYTES), { mode: 0o600, flag: "wx" });
  } catch (error) {
    // Two first runs at once: the other one made it.
    if (/** @type {NodeJS.ErrnoException} */ (error).code !== "EEXIST") throw error;
  }
  return read();
}

/**
 * Run at most `most` jobs at once; the rest wait their turn in order.
 * @param {number} most
 */
export function createLimit(most) {
  let running = 0;
  /** @type {(() => void)[]} */
  const waiting = [];
  /** @template T @param {() => Promise<T>} job @returns {Promise<T>} */
  return async (job) => {
    if (running >= most) await new Promise((go) => waiting.push(() => go(undefined)));
    running++;
    try {
      return await job();
    } finally {
      running--;
      waiting.shift()?.();
    }
  };
}
