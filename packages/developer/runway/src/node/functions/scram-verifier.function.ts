/**
 * Stackra file contract:
 * Purpose: `scramVerifier(password, salt?, iterations?)`, the SCRAM-SHA-256 verifier Postgres stores for a password
 *          (RFC 5802, RFC 7677; Postgres's `pg_authid.rolpassword` form
 *          `SCRAM-SHA-256$<iterations>:<salt>$<StoredKey>:<ServerKey>`) of a login role's password (`newDataPassword`'s;
 *          ADR 0544 decision 7). A rotation sends only the verifier (`ALTER ROLE ... PASSWORD
 *          'SCRAM-SHA-256$...'`), so the plaintext never reaches the server, its log or `pg_stat_statements`.
 * Boundary: node only (`node:crypto`; ADR 0544's contract lists it with the core functions, but the core entry stays
 *           bundle-safe with no `node:*` import, so it lives here). Generated passwords are 32 random bytes in
 *           base64url, plain ASCII, so SASLprep leaves them unchanged and no normalisation is needed; a password with
 *           other characters is hashed as its UTF-8 bytes, which is what Postgres does when SASLprep does not apply.
 *           Neither function logs or keeps what it is given.
 * Runtime: node
 * Governing contract: ADR 0544 (decision 7; STA-3644; proposed, STA-3616); RFC 5802; RFC 7677.
 */
import { createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";

/** Postgres's default `scram_iterations`. */
const ITERATIONS = 4096;

/** Postgres's salt length, in bytes. */
const SALT_BYTES = 16;

/**
 * The verifier of `password`.
 *
 * @param salt - a fixed salt, for tests; a fresh random one by default.
 * @example
 * const verifier = scramVerifier(password);
 * // SCRAM-SHA-256$4096:<salt>$<StoredKey>:<ServerKey>
 */
export function scramVerifier(
  password: string,
  salt: Uint8Array = randomBytes(SALT_BYTES),
  iterations: number = ITERATIONS,
): string {
  const salted = pbkdf2Sync(Buffer.from(password, "utf8"), salt, iterations, 32, "sha256");
  const clientKey = createHmac("sha256", salted).update("Client Key").digest();
  const storedKey = createHash("sha256").update(clientKey).digest();
  const serverKey = createHmac("sha256", salted).update("Server Key").digest();
  return `SCRAM-SHA-256$${iterations}:${Buffer.from(salt).toString("base64")}$${storedKey.toString("base64")}:${serverKey.toString("base64")}`;
}
