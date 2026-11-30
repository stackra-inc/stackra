/**
 * Stackra file contract:
 * Purpose: `DevIssuerSet`, the dev sign-in's parsed `STACKRA_DEV_ISSUER_KEYS` (STA-2795, STA-2810): the dev issuer's
 *          public ES256 keys and, when `stackra dev` names one, the workspace's seeded dev user.
 * Boundary: a type only; `devIssuerSet` parses and checks it, and only answers it under `stackra dev`.
 * Runtime: node
 * Governing contract: ADR 0206 (amendment of 2026-11-26: the dev issuer); STA-2810.
 */
import type { PublicId } from "@stackra/contracts";

/** A parsed dev set. */
export interface DevIssuerSet {
  /** The public keys, each ES256 with its `kid` and no private member. */
  readonly keys: readonly (JsonWebKey & { readonly kid: string })[];

  /** The seeded dev user (`stackra_dev_user`); absent when the set names none. */
  readonly user?: PublicId<"usr">;
}
