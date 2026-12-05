/**
 * Stackra file contract:
 * Purpose: `AssistantConfigLayer`, what an organisation, tenant or person may set over a product's `AssistantConfig`:
 *          any part of it, at any depth, all optional.
 * Boundary: a type only. The shape allows every path so a stored layer type-checks, but `effectiveConfig` applies a
 *           path only by its rule in `ASSISTANT_CONFIG_NARROWING`; a path with no rule, or a value of the wrong type,
 *           is ignored, so a layer can only narrow.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 31).
 */
import type { AssistantConfig } from "#contracts/config/assistant-config.type";

/** Every key optional, at every depth; arrays and leaves are replaced whole. */
type DeepPartial<T> = T extends readonly unknown[]
  ? T
  : T extends object
    ? { readonly [K in keyof T]?: DeepPartial<T[K]> }
    : T;

/** One layer over a product's configuration. */
export type AssistantConfigLayer = DeepPartial<AssistantConfig>;
