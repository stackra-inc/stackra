/**
 * Stackra file contract:
 * Purpose: `EdgeHeaderSignatureInput`, the fields the edge Worker's header-only signature covers for a typed route
 *          (STA-2946): the four identity headers (the tenant hint among them), the public host, the request id (the
 *          replay nonce), the timestamp, the method and the path. No body hash: a typed Encore endpoint parses the body
 *          before any guard runs, so its guards never see the bytes; TLS protects the body between the edge and the
 *          origin.
 * Boundary: a type only. How the fields are joined into the signed bytes is fixed once in `signEdgeHeaders`; the Worker
 *           and the guard share this shape so neither drops a field. `scope` is null on a platform host.
 * Runtime: isomorphic
 * Governing contract: ADR 0437 (decision 4; STA-2946 note of 2026-11-30: header-only signing for typed routes).
 */

/** What one header-only edge signature covers. */
export interface EdgeHeaderSignatureInput {
  /** The tenant hint: the scope id the Worker resolved from the host, or null on a platform host. */
  readonly scope: string | null;

  /** The product key. */
  readonly product: string;

  /** The surface key. */
  readonly surface: string;

  /** The identity realm. */
  readonly realm: string;

  /** The public hostname the request reached the edge on, lower case. */
  readonly host: string;

  /** The request id, also the replay nonce. */
  readonly requestId: string;

  /** When the Worker signed, Unix seconds; the API refuses one outside its allowed age. */
  readonly timestamp: number;

  /** The HTTP method, upper case. */
  readonly method: string;

  /** The path and query as forwarded. */
  readonly path: string;
}
