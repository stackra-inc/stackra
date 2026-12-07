/**
 * Stackra file contract:
 * Purpose: `DevIssuerState`, the content of a workspace's `.stackra/dev-issuer.json`: the dev issuer's key pair, the
 *          seeded dev user every `stackra dev token` names unless told otherwise, and the dev scope that token acts in
 *          unless told otherwise (STA-2829).
 * Boundary: a type only; `ensureDevIssuer` writes and checks it.
 * Runtime: node
 * Governing contract: ADR 0206 (amendment of 2026-11-26: the dev issuer); STA-2795; STA-2829.
 */
import type { DevIssuerKey } from "@stackra/app";

/** A workspace's dev sign-in. */
export interface DevIssuerState {
  /** The dev issuer's key pair. */
  readonly key: DevIssuerKey;

  /** The seeded dev user. */
  readonly user: {
    /** Its `usr_` public id, made once per workspace. */
    readonly id: string;
    /** Its display name. */
    readonly name: string;
    /** Its email, under `example.test`, never a real mailbox. */
    readonly email: string;
  };

  /** The dev scope: the node a service's `stackra dev` boot adds under its scope root (the dev tenant). */
  readonly scope: {
    /** Its `scp_` public id, made once per workspace (added to a file made before it existed). */
    readonly id: string;
  };
}
