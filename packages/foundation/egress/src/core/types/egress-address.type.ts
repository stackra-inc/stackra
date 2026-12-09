/**
 * Stackra file contract:
 * Purpose: `EgressAddress`, one address a host name resolved to: the address text and its family.
 * Boundary: a type only; a resolver builds it, `assertEgress` checks it against the floor, and the Node runtime
 *           connects to exactly the first one it checked.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 2).
 */

/** One resolved address. */
export interface EgressAddress {
  /** The address (`93.184.215.14`, `2606:2800:21f:cb07:6820:80da:af6b:8b2c`). */
  readonly address: string;

  /** 4 or 6. */
  readonly family: 4 | 6;
}
