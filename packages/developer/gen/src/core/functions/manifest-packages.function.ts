/**
 * Stackra file contract:
 * Purpose: `manifestPackages`, the `@stackra/*` packages a host's generated files import once it declares the package
 *          of this manifest: what its drivers and services wire from (driver candidates, their tokens and config, and
 *          service tokens), `@stackra/console` when it has commands (the host's console entry imports `createConsole`,
 *          ADR 0506), and the packages of the server contributions gen binds for it in a service
 *          (`SERVER_CONTRIBUTIONS`: `@stackra/cache` brings the query cache evictor of `@stackra/actions`, STA-1445).
 * Boundary: pure. Over-listing is the safe side: the result only feeds `transitiveRefusals`, which names the whole
 *           missing set in one run (R1 of the 0.34.0 CLI test matrix: the console and the evictor's package used to
 *           surface one gen run later each, STA-3471).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 25: a dependency's facts come from its manifest); ADR 0003; ADR 0506
 *                     (decision 6: the console entry); STA-1445; STA-3462; STA-3471.
 */
import type { StackraManifest } from "@stackra/contracts";

import { SERVER_CONTRIBUTIONS } from "#core/constants/server-contributions.constant";

/** The package a specifier names. */
function packageOf(specifier: string): string {
  const parts = specifier.split("/");
  return (specifier.startsWith("@") ? parts.slice(0, 2) : parts.slice(0, 1)).join("/");
}

/** Every `from` string under a token, class reference or list of them. */
function froms(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(froms);
  if (typeof value !== "object" || value === null) return [];
  const { from, class: type, of } = value as Record<string, unknown>;
  return [...(typeof from === "string" ? [from] : []), ...froms(type), ...froms(of)];
}

/**
 * The `@stackra/*` packages a host of `manifest` imports for it, sorted: its drivers' and services' tokens, the console
 * for its commands and its server contributions' classes.
 *
 * @param manifest - a package's committed manifest.
 * @example
 * manifestPackages(identityManifest); // ["@stackra/config", "@stackra/scope", "@stackra/storage"]
 */
export function manifestPackages(manifest: StackraManifest): string[] {
  const found = new Set<string>();
  const add = (value: unknown): void => {
    for (const from of froms(value)) if (from.startsWith("@stackra/")) found.add(packageOf(from));
  };
  for (const driver of manifest.drivers ?? []) {
    add(driver["config"]);
    for (const candidate of Object.values((driver["classes"] ?? {}) as Record<string, unknown>)) {
      const { deps } = (candidate ?? {}) as Record<string, unknown>;
      add(deps);
    }
  }
  const services = manifest["services"];
  if (Array.isArray(services))
    for (const entry of services as unknown[])
      add(((entry ?? {}) as Record<string, unknown>)["deps"]);
  // A host's console entry runs the package's commands through `createConsole` of @stackra/console.
  if ((manifest.commands ?? []).length > 0) found.add("@stackra/console");
  // What gen binds in a service that declares this package: the contribution's class and its tokens.
  for (const contribution of SERVER_CONTRIBUTIONS)
    if (contribution.package === manifest.package) {
      add(contribution.provide);
      add(contribution.deps);
    }
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds
  return [...found].sort();
}
