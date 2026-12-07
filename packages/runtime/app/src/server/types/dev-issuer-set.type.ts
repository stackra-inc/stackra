/**
 * Stackra file contract:
 * Purpose: `DevIssuerSet`, the dev sign-in's parsed `STACKRA_DEV_ISSUER_KEYS` (STA-2795, STA-2810): the dev issuer's
 *          public ES256 keys and, when `stackra dev` names them, the workspace's seeded dev user and its dev scope.
 * Boundary: a type only; `devIssuerSet` parses and checks it, and only answers it under `stackra dev`.
 * Runtime: node
 * Governing contract: ADR 0206 (amendment of 2026-11-26: the dev issuer); STA-2810; STA-2829.
 */
import type { PublicId } from "@stackra/contracts";

/** A parsed dev set. */
export interface DevIssuerSet {
  /** The public keys, each ES256 with its `kid` and no private member. */
  readonly keys: readonly (JsonWebKey & { readonly kid: string })[];

  /** The seeded dev user (`stackra_dev_user`); absent when the set names none. */
  readonly user?: PublicId<"usr">;

  /** The workspace's dev scope (`stackra_dev_scope`), the node `stackra dev token` acts in; absent when unnamed. */
  readonly scope?: PublicId<"scp">;
}
