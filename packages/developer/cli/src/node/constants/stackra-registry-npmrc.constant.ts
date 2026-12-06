/**
 * Stackra file contract:
 * Purpose: `STACKRA_REGISTRY_NPMRC`, the `.npmrc` lines of a new workspace root: each Stackra scope (`ITEM_SCOPES`:
 *          `@stackra`, `@stackra-pro`) resolves from the Stackra registry (ADR 0453), which `registryOrigin` reads back,
 *          so neither ever falls back to npmjs, where anyone can publish under those names.
 * Boundary: names the registry URL only; authentication comes from the developer's own login, never from this file.
 * Runtime: node
 * Governing contract: ADR 0453 (decision 1: one registry host; decision 10: the consumer `.npmrc` maps both scopes).
 */
import { ITEM_SCOPES } from "#node/constants/item-scopes.constant";
import { REGISTRY_ORIGIN_DEFAULT } from "#node/constants/registry-origin-default.constant";

/** The `.npmrc` text of a new workspace root: one line per Stackra scope, free first. */
export const STACKRA_REGISTRY_NPMRC = ITEM_SCOPES.map(
  (scope) => `${scope}:registry=${REGISTRY_ORIGIN_DEFAULT}\n`,
).join("");
