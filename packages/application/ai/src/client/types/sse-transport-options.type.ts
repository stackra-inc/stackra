/**
 * Stackra file contract:
 * Purpose: `SseTransportOptions`, what `createSseTransport` takes: the assistant URL (a `GET` with
 *          `threadId` and `after` streams server messages as server-sent events; a `POST` of one JSON client message
 *          writes), the `fetch` to use, the host's connectivity port, and the backoff's jitter source.
 * Boundary: a type only. The URL carries no secret; the session authenticates both requests.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 13: SSE as the fallback, carrying the same envelope).
 */
import type { Connectivity } from "#client/types/connectivity.type";

/** How to reach the assistant over SSE. */
export interface SseTransportOptions {
  /** The `https:` URL of the assistant's SSE endpoint. */
  readonly url: string;

  /** The fetch to use; `globalThis.fetch` when absent (Expo hosts pass `expo/fetch`, which streams). */
  readonly fetch?: typeof fetch | undefined;

  /** The host's online report. */
  readonly connectivity?: Connectivity | undefined;

  /** Mints a sign-in ticket from the host's endpoint (60 seconds, single use, one person and thread), sent in the
   *  stream request's `x-assistant-ticket` header, never the URL. */
  readonly ticket?: (() => string | Promise<string>) | undefined;

  /** How long a mint may take, in milliseconds (10,000 by default). */
  readonly ticketTimeout?: number | undefined;

  /** The last `seq` the caller already applied (a fallback taking over); the first `hello` resumes after it. */
  readonly after?: number | undefined;

  /** The jitter source of the backoff (`Math.random` by default). */
  readonly random?: (() => number) | undefined;
}
