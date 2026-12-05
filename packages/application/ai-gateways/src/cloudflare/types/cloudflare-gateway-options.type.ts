/**
 * Stackra file contract:
 * Purpose: `CloudflareGatewayOptions`, how `createCloudflareGateway` reaches a Cloudflare AI Gateway: the account and
 *          gateway ids, the token the host resolves at run time, the `fetch` to use, the rate card, the meter, and the
 *          provider key and base URL.
 * Boundary: a type only. The token is a function the host fills from its secret store (ADR 0100 decision 14): no key,
 *           value or `.env` is read here, and the token is never logged.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 29 and 30); ADR 0100 (decision 14).
 */
import type { GatewayUsage } from "#cloudflare/types/gateway-usage.type";
import type { ModelPrice } from "#cloudflare/types/model-price.type";

/** How to reach a Cloudflare AI Gateway. */
export interface CloudflareGatewayOptions {
  /** The Cloudflare account id (letters, digits, `_` and `-`). */
  readonly accountId: string;

  /** The AI Gateway's id (letters, digits, `_` and `-`). */
  readonly gateway: string;

  /** The gateway token, resolved by the host at call time. */
  readonly token: () => string | Promise<string>;

  /** The prices by model id (`openai/gpt-4o-mini`); a model with none is metered at 0 cents. */
  readonly prices: Readonly<Record<string, ModelPrice>>;

  /** Receives each call's usage, a cut stream's included. */
  readonly meter: (usage: GatewayUsage) => void | Promise<void>;

  /** Hears a usage the meter failed to take, so the host records it; the answer is kept and nothing is retried. */
  readonly onMeterFailure?: ((usage: GatewayUsage) => void) | undefined;

  /** The fetch to use; `globalThis.fetch` when absent. */
  readonly fetch?: typeof fetch | undefined;

  /** The provider key route rows name; `cloudflare` when absent. */
  readonly provider?: string | undefined;

  /** The gateway's base URL, `https:` only; `https://gateway.ai.cloudflare.com/v1` when absent. */
  readonly baseUrl?: string | undefined;
}
