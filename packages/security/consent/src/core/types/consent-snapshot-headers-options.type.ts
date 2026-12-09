/**
 * Stackra file contract:
 * Purpose: `ConsentSnapshotHeadersOptions`, what `consentSnapshotHeaders` takes: where the consent endpoint is, how to
 *          build the request for a snapshot (the ledger's `snapshotRequest`), how long the endpoint may take, and the
 *          terminal fetch and clock to use.
 * Boundary: a type only. `fetch` must not be a client whose session asks these headers (it would wait on itself), so
 *           the default is the platform's `fetch`, which `outboundFetch` sends through.
 * Runtime: isomorphic
 * Governing contract: ADR 0472 (decision 1); ADR 0260 (amendment 2026-12-09, STA-3923: `timeout`).
 */
import type { Duration } from "@stackra/contracts";
import type { Transport } from "@stackra/transport";

import type { ConsentSnapshotRequest } from "#contracts/types/consent-snapshot-request.type";

/** How a client gets its consent snapshot. */
export interface ConsentSnapshotHeadersOptions {
  /** The API origin the consent endpoint is under (`https://api.example.com`); a trailing slash is dropped. */
  readonly baseUrl: string;

  /** The request for a snapshot, asked on every call so a changed decision is fetched at once. */
  readonly snapshotRequest: () => ConsentSnapshotRequest;

  /**
   * How long the endpoint may take to answer: the app's configured value; `OUTBOUND_DEFAULTS.authTimeout` (5 seconds)
   * when absent, since every API call waits on these headers. Past it the call goes without a snapshot.
   */
  readonly timeout?: Duration;

  /** The terminal fetch `outboundFetch` sends the request through; the platform's when absent. */
  readonly fetch?: Transport;

  /** The clock in milliseconds since the epoch; `Date.now` when absent. */
  readonly now?: () => number;
}
