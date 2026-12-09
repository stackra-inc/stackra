/**
 * Stackra file contract:
 * Purpose: `vaultChangeLine(change)`, the one printed line of a vault run's object: `<kind> <target>: <status>`, with
 *          the detail in brackets (`secret billing/staging:/runtime/STACKRA_VISITOR_SIGNING_KEY: would-create (HMAC-SHA-256
 *          key, 32 random bytes, base64url)`).
 * Boundary: pure; a `VaultChange` holds names and statuses only, so the line does too.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); ADR 0173; STA-3858.
 */
import type { VaultChange } from "#core/types/vault-change.type";

/**
 * The line of `change`.
 *
 * @example
 * vaultChangeLine({ kind: "folder", target: "os/staging:/runtime/platform", status: "created" });
 * // "folder os/staging:/runtime/platform: created"
 */
export function vaultChangeLine(change: VaultChange): string {
  return `${change.kind} ${change.target}: ${change.status}${change.detail === undefined ? "" : ` (${change.detail})`}`;
}
