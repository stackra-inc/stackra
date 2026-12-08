/**
 * Stackra file contract:
 * Purpose: `wfpSecretNamesOf`, the secrets a `cloudflare-wfp` upload binds as `secret_text`, binding name to the env
 *          var (vault secret NAME) its value is read from: every `@Secret` the bundled services read (gen's facts) less
 *          those the settings move to the Secrets Store, the outbound hook's gateway token, and the tick route's bearer
 *          when the bundle runs a cron.
 * Boundary: pure; names only, never a value. Sorted by binding, so a plan and a record read the same every time.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 8, amendment of 2026-12-08); ADR 0173.
 */
import type { CloudflareWfpSettings } from "#core/types/cloudflare-wfp-settings.type";
import type { WorkerBundleFacts } from "#core/types/worker-bundle-facts.type";

/** Orders binding rows by binding name, in code-point order. */
const order = ([left]: [string, string], [right]: [string, string]): number =>
  left < right ? -1 : left > right ? 1 : 0;

/**
 * The secret bindings of `bundle` under `settings`, each with the env var its value comes from.
 *
 * @example
 * wfpSecretNamesOf(bundle, settings); // { APP_SERVICES_TOKEN: "TANEL_APP_TOKEN", STACKRA_TICK_KEY: "STACKRA_TICK_KEY" }
 */
export function wfpSecretNamesOf(
  bundle: Pick<WorkerBundleFacts, "secrets" | "crons">,
  settings: Pick<CloudflareWfpSettings, "service" | "outbound" | "tick">,
): Readonly<Record<string, string>> {
  const stored = new Set(Object.keys(settings.service.secretsStore?.secrets ?? {}));
  const names: [string, string][] = bundle.secrets
    .filter((name) => !stored.has(name))
    .map((name) => [name, name]);
  if (settings.outbound?.token !== undefined)
    names.push([settings.outbound.token.binding, settings.outbound.token.secret]);
  if (bundle.crons.length > 0) names.push([settings.tick.secret, settings.tick.secret]);
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts the array built here; toSorted is ES2023 and the base lib is ES2022
  const sorted = names.sort(order);
  return Object.fromEntries(sorted);
}
