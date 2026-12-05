/**
 * Stackra file contract:
 * Purpose: `assistantConfigOf(product)`, a product's complete `AssistantConfig`: its own partial configuration laid
 *          over `ASSISTANT_CONFIG_DEFAULTS` (objects merged key by key, arrays and leaves replaced whole), then
 *          checked by `ASSISTANT_CONFIG_SCHEMA`.
 * Boundary: pure; throws on any error, so the assistant refuses to start rather than run on a half-valid
 *           configuration (plan section 5: missing configuration fails closed). The input is not changed.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 31); the approved kit plan, section 5.
 */
import type { AssistantConfigLayer } from "#contracts/config/assistant-config-layer.type";
import { ASSISTANT_CONFIG_SCHEMA } from "#contracts/config/assistant-config-schema.constant";
import type { AssistantConfig } from "#contracts/config/assistant-config.type";
import { ASSISTANT_CONFIG_DEFAULTS } from "#core/constants/assistant-config-defaults.constant";

/** True for a plain object (not an array, not null). */
const isPlain = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** `over` laid on `under`: objects merged key by key, everything else replaced. */
function lay(under: unknown, over: unknown): unknown {
  if (over === undefined) return under;
  if (!isPlain(under) || !isPlain(over)) return over;
  const merged: Record<string, unknown> = { ...under };
  for (const [key, value] of Object.entries(over)) merged[key] = lay(under[key], value);
  return merged;
}

/**
 * The product's complete configuration.
 *
 * @throws ZodError when the merged configuration fails the schema (a missing id, gateway, prompt or region).
 * @example
 * const config = assistantConfigOf({ id: "app.shop", enabled: true, server: { models: { gateway: "mock" } } });
 */
export function assistantConfigOf(product: AssistantConfigLayer): AssistantConfig {
  return ASSISTANT_CONFIG_SCHEMA.parse(lay(ASSISTANT_CONFIG_DEFAULTS, product));
}
