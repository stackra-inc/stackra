/**
 * Stackra file contract:
 * Purpose: `WfpModule`, one module part of a user Worker upload: its name as the main module and imports refer to it,
 *          its media type (`application/javascript+module`, `application/wasm`, `text/plain`, `application/octet-stream`)
 *          and its bytes.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08).
 */

/** One module of an upload. */
export interface WfpModule {
  /** The module's name (`worker.js`, `chunk-1.js`). */
  readonly name: string;

  /** The part's media type. */
  readonly type: string;

  /** The module's bytes. */
  readonly content: Uint8Array;
}
