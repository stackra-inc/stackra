/**
 * Stackra file contract:
 * Purpose: `RemoteStepGatewayOptions`, how `createRemoteStepGateway` reaches a remote worker: its URL, the key id and
 *          HMAC key both sides share, the `fetch`, the provider key and the clock.
 * Boundary: a type only. The key is a Web Crypto `CryptoKey` the host imports from its secret store; nothing reads a
 *           key or logs one here.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29); ADR 0100 (decision 14).
 */

/** How to reach a remote step worker. */
export interface RemoteStepGatewayOptions {
  /** The worker's step URL. */
  readonly url: string;
  /** The id of the shared key. */
  readonly kid: string;
  /** The shared HMAC SHA-256 key. */
  readonly key: CryptoKey;
  /** The fetch to use; `globalThis.fetch` when absent. */
  readonly fetch?: typeof fetch | undefined;
  /** The provider key route rows name; `remote_step` when absent. */
  readonly provider?: string | undefined;
  /** The current time in epoch milliseconds (`Date.now` by default). */
  readonly now?: (() => number) | undefined;
}
