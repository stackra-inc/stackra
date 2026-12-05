/**
 * Stackra file contract:
 * Purpose: `RemoteStepHandlerOptions`, what `createRemoteStepHandler` serves with: the accepted keys by id, the step
 *          runner (the worker's own model call) and the clock.
 * Boundary: a type only. The runner receives the verified step and answers text and counts; it logs nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */
import type { RemoteStep } from "#remote-step/types/remote-step.type";
import type { RemoteStepAnswer } from "#remote-step/types/remote-step-answer.type";

/** How a worker serves remote steps. */
export interface RemoteStepHandlerOptions {
  /**
   * The accepted keys by id (a rotation keeps the previous one for a while). A key id is not a secret: it travels in
   * a header; the HMAC key is the secret. Prefer a non-guessable id (a random one per key) all the same, so a probe
   * cannot tell which keys exist.
   */
  readonly keys: Readonly<Record<string, CryptoKey>>;
  /** Runs one verified step. */
  readonly run: (step: RemoteStep) => Promise<RemoteStepAnswer>;
  /**
   * Claims a request's nonce once for the skew window (the shape of `@stackra/app`'s `EdgeNonceStore.claim`; bind the
   * shared store when the worker runs on several instances), so a captured request cannot be replayed.
   */
  readonly claim: (nonce: string, ttlSeconds: number) => Promise<boolean>;
  /** The current time in epoch milliseconds (`Date.now` by default). */
  readonly now?: (() => number) | undefined;
}
