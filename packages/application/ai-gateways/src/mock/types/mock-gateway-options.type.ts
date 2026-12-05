/**
 * Stackra file contract:
 * Purpose: `MockGatewayOptions`, what `createMockGateway` answers with: its provider key, and the scripted answer to a
 *          prompt (the messages and the model id), with an optional failure to rehearse a fallback.
 * Boundary: a type only; tests and demos supply the script.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 39: gateway tests on the mock).
 */
import type { PlainMessage } from "#core/types/plain-message.type";

/** How the mock answers. */
export interface MockGatewayOptions {
  /** The provider key route rows name; `mock` when absent. */
  readonly provider?: string | undefined;

  /** The answer to one prompt; throw from it to rehearse a provider failure. */
  readonly answer: (messages: readonly PlainMessage[], model: string) => string | Promise<string>;
}
