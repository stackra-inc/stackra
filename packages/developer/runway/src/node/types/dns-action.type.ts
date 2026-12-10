/**
 * Stackra file contract:
 * Purpose: `DnsAction`, one of the actions `runway dns` runs (`DNS_ACTIONS`, STA-3856).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3856.
 */
import type { DNS_ACTIONS } from "#node/constants/dns-actions.constant";

/** One of `plan`, `apply`, `drift`, `status`. */
export type DnsAction = (typeof DNS_ACTIONS)[number];
