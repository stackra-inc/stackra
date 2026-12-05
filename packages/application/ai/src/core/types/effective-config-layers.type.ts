/**
 * Stackra file contract:
 * Purpose: `EffectiveConfigLayers`, what `effectiveConfig` takes: the product's complete configuration and the
 *          organisation, scope and person layers over it, widest first. The scope layer is ADR 0538's tenant layer, named
 *          by house rule R-59 (the word `tenant` stays in `@stackra/tenancy`).
 * Boundary: a type only. Each layer is optional; an absent layer narrows nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 31).
 */
import type { AssistantConfigLayer } from "#contracts/config/assistant-config-layer.type";
import type { AssistantConfig } from "#contracts/config/assistant-config.type";

/** The product configuration and the layers over it. */
export interface EffectiveConfigLayers {
  /** The product's complete configuration (`assistantConfigOf`). */
  readonly product: AssistantConfig;

  /** The organisation's layer. */
  readonly organisation?: AssistantConfigLayer | undefined;

  /** The scope's layer (the tenant, in ADR 0538's words). */
  readonly scope?: AssistantConfigLayer | undefined;

  /** The person's own layer. */
  readonly person?: AssistantConfigLayer | undefined;
}
