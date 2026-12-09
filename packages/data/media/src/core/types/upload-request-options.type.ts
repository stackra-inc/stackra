/**
 * Stackra file contract:
 * Purpose: `UploadRequestOptions`, what `sendUploadRequest` takes beside the request: the call site's name and how long
 *          the request waits for its response headers.
 * Boundary: a type only. The timeout is `MediaConfig`'s (`requestTimeout` for a call without file bytes, `uploadTimeout`
 *           for one with); nothing here has a default.
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (decision 2); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import type { Duration } from "@stackra/contracts";

/** What one upload request is called and how long it waits. */
export interface UploadRequestOptions {
  /** The call site's name for observers (`media.upload_put`). */
  readonly name: string;

  /** How long the request waits for the response headers. */
  readonly timeout: Duration;
}
