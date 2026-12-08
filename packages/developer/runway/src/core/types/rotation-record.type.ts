/**
 * Stackra file contract:
 * Purpose: `RotationRecord`, what a credential rotation did: the vault path and names written, the alternate now active
 *          and when the replaced one is retired.
 * Boundary: type only; never a password, a verifier or a URL with a password.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** One rotation; names and times only. */
export interface RotationRecord {
  /** The role group rotated. */
  readonly role: string;
  /** Where the new secrets were written, as `<project>/<environment>:<path>`. */
  readonly vaultPath: string;
  /** The secret names written there. */
  readonly names: readonly string[];
  /** The alternate that now logs in. */
  readonly active: "a" | "b";
  /** The alternate the rotation replaced, or null on the first rotation. */
  readonly replaced: "a" | "b" | null;
  /** ISO time of the rotation. */
  readonly rotatedAt: string;
  /** ISO time after which `retireCredentials` may disable `replaced`. */
  readonly retireAfter: string;
}
