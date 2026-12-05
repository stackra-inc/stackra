/**
 * Stackra file contract:
 * Purpose: `RemoteStep`, the body of one signed remote step request: the version, the model id, the region, the prompt
 *          as plain messages and the call's limits.
 * Boundary: a type only. It travels signed and is never logged by either side.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */
import type { PlainMessage } from "#core/types/plain-message.type";

/** One step for a remote worker. */
export interface RemoteStep {
  /** The wire version. */
  readonly v: 1;
  /** The model id the route chose. */
  readonly model: string;
  /** The data region the route chose. */
  readonly region: string;
  /** The prompt, as plain messages. */
  readonly messages: readonly PlainMessage[];
  /** The most output tokens, when the call limits them. */
  readonly maxOutputTokens?: number | undefined;
  /** The temperature, when the call sets one. */
  readonly temperature?: number | undefined;
}
