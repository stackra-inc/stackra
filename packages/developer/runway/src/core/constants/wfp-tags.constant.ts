/**
 * Stackra file contract:
 * Purpose: `WFP_TAGS`, the prefixes of the five tags the `cloudflare-wfp` destination writes on a user Worker: the
 *          tenant id, the app id, the environment, the commit SHA (which `current` and `verify` read back) and the
 *          bundle hash (which makes a repeat upload of the same bundle a no-op), each `<prefix><value>`.
 * Boundary: data only. Lower-case letters, digits and dashes, so a host can filter scripts by tag; a value carries no
 *           secret (the hash covers code and metadata, never a secret's text).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08); STA-3622.
 */

/** The tag prefixes. */
export const WFP_TAGS = {
  /** Names the tenant that owns the script, so a deploy never replaces another tenant's Worker. */
  tenant: "tenant-",
  /** Names the app the script bundles. */
  app: "app-",
  /** Names the Runway environment the script serves. */
  environment: "env-",
  /** Records the commit SHA that `current` and `verify` read back. */
  sha: "sha-",
  /** Records the bundle hash, so a repeat upload of the same bundle changes nothing. */
  bundle: "bundle-",
} as const;
