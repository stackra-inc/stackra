/**
 * Stackra file contract:
 * Purpose: `CodeSendRequest`, one emailed sign-in code send the host asks `CodeSendLimitsService` about: the address
 *          the code goes to, the caller's network address and the tier the host proved.
 * Boundary: a type only. The address is hashed before it reaches a counter key and is never logged; the network
 *           address is the edge's (`CF-Connecting-IP`), never a header the client sets.
 * Runtime: isomorphic
 * Governing contract: STA-3683.
 */
import type { CodeSendTier } from "#contracts/enums/code-send-tier.enum";

/** One code send to check. */
export interface CodeSendRequest {
  /** The email address the code would go to, as typed; the service lower-cases and trims it before hashing. */
  readonly address: string;

  /** The caller's network address as the edge saw it; `null` when there is none (the per-network limit is skipped). */
  readonly network: string | null;

  /** The client tier the host proved (`web`, `native`, `native_unattested`). */
  readonly tier: CodeSendTier;
}
