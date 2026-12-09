/**
 * Stackra file contract:
 * Purpose: `rootKeyRingSecretOf(root, environment, bound)`, the name of the tenant root key secret one environment
 *          needs, or undefined (ADR 0188, amendment of 2026-12-08; STA-3856): the environment's root
 *          `defaults.service.config` selects `@stackra/tenancy`'s `secret` KeyProvider (`tenancy.tenant_keys.driver:
 *          secret`, reading the config map the way gen's `workerConfigValues` does, the longest dotted key first), and
 *          its `rootKeysSecret` names the secret (`STACKRA_TENANT_ROOT_KEYS` by default); or a Worker member binds that
 *          default name through `service.secretsStore`, which only that driver reads. `vaultLayoutOf` then declares it
 *          as a `tenant-root-keys` secret, so `runway secrets ensure` makes it once and copies it into the Secrets
 *          Store, and the owner never does.
 * Boundary: pure; names only. A member's own runway config is not read here (the root runway is the vault's input);
 *           gen's Workers facts still list the secret for a member that selects the driver in its own file, and the
 *           Secrets Store binding then triggers the second rule.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (amendment of 2026-12-08); ADR 0525 (amendment of 2026-12-09); ADR 0173; STA-3856.
 */
import type { RootRunway } from "#core/types/root-runway.type";

/** The secret the `secret` KeyProvider reads unless `tenancy.tenant_keys.rootKeysSecret` renames it. */
const DEFAULT_NAME = "STACKRA_TENANT_ROOT_KEYS";

/** The value at `reference` (`tenancy.tenant_keys.driver`) of a runway config map, longest dotted key first. */
function configValueOf(
  config: Readonly<Record<string, unknown>> | undefined,
  reference: string,
): unknown {
  if (config === undefined) return undefined;
  const parts = reference.split(".");
  for (let split = parts.length - 1; split >= 1; split -= 1) {
    const key = parts.slice(0, split).join(".");
    if (!Object.hasOwn(config, key)) continue;
    let value: unknown = config[key];
    for (const part of parts.slice(split))
      value =
        typeof value === "object" && value !== null
          ? (value as Record<string, unknown>)[part]
          : undefined;
    return value;
  }
  return undefined;
}

/**
 * The tenant root key secret `environment` needs, or undefined.
 *
 * @param root - the parsed root runway.
 * @param environment - the runway environment (`staging`).
 * @param bound - the names the environment's Worker members bind through the Secrets Store.
 * @example
 * rootKeyRingSecretOf(root, "staging", []); // "STACKRA_TENANT_ROOT_KEYS" when staging selects the secret driver
 */
export function rootKeyRingSecretOf(
  root: RootRunway,
  environment: string,
  bound: readonly string[],
): string | undefined {
  const environments = root.environments as Readonly<
    Record<string, { defaults?: { service?: { config?: Record<string, unknown> } } } | undefined>
  >;
  const config = environments[environment]?.defaults?.service?.config;
  if (configValueOf(config, "tenancy.tenant_keys.driver") === "secret") {
    const named = configValueOf(config, "tenancy.tenant_keys.rootKeysSecret");
    return typeof named === "string" && named !== "" ? named : DEFAULT_NAME;
  }
  return bound.includes(DEFAULT_NAME) ? DEFAULT_NAME : undefined;
}
