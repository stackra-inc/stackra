/**
 * Stackra file contract:
 * Purpose: `newDataPassword`, a new random password for a Figentra Data login role (ADR 0544 decision 7).
 * Boundary: the value is handed to the vault blind and set on Postgres only as its SCRAM verifier; never logged.
 * Runtime: node
 * Governing contract: ADR 0544 (decision 7; STA-3644; proposed, STA-3616); RFC 5802; RFC 7677.
 */
import { randomBytes } from "node:crypto";

/**
 * A new login password: 32 random bytes in base64url (43 characters, URL-safe, no quoting needed anywhere).
 *
 * @example
 * const password = newDataPassword();
 */
export function newDataPassword(): string {
  return randomBytes(32).toString("base64url");
}
