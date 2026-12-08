/**
 * Stackra file contract:
 * Purpose: `RemoteToolFailure`, the failed answer of a `RemoteToolSource` listing or call: the refusal code, the HTTP
 *          status when the server answered with one, and the JSON-RPC error code when the server sent an error.
 * Boundary: a type only; it never carries a response body, a header, a server's error message or a credential.
 * Runtime: isomorphic
 * Governing contract: ADR 0492; wave-3 plan Q14; STA-3540.
 */
import type { RemoteToolRefusal } from "#contracts/enums/remote-tool-refusal.enum";

/** A refused listing or call. */
export interface RemoteToolFailure {
  /** Not listed or not called. */
  readonly ok: false;

  /** Why the listing or call was refused. */
  readonly refusal: RemoteToolRefusal;

  /** The HTTP status, for `http_error` and for a `too_large` answer. */
  readonly status?: number;

  /** The JSON-RPC error code, for `server_error` (`-32602` for an unknown tool or bad arguments). */
  readonly code?: number;
}
