/**
 * Stackra file contract:
 * Purpose: `secretsStoreRequirementsOf(root, environment?)`, every Secrets Store secret the root runway's Worker
 *          members bind (`targets.cloudflare-workers.members.<key>.service.secretsStore.secrets`, binding to store
 *          secret name): the required list a vault to Secrets Store sync checks before it runs
 *          (`checkSecretsStoreSync`). Each name is resolved per environment by `secretsStoreNamesOf` (STA-3796): with
 *          `environment`, every row is that environment's name; without it, a member whose names never vary (no
 *          `{environment}` and no override) gives one row per binding as before, and a member whose names vary gives
 *          one row per deployed environment the root declares (preview, staging, production; staging and production
 *          when it declares none), each row naming its environment, the same name listed once.
 * Boundary: pure; names only. A root with no Workers target, or whose target does not parse, requires nothing here:
 *           `runway validate` reports a broken target, this function never guesses at one. A name that cannot be
 *           resolved (an override that renders an invalid name) is listed as written, so the preflight names it as
 *           invalid instead of passing without it.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 8); STA-3698; STA-3796.
 */
import { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";
import { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { secretsStoreNamesOf } from "#core/functions/secrets-store-names-of.function";
import type { SecretsStoreRequirement } from "#core/types/secrets-store-requirement.type";
import type { WorkerServiceSettings } from "#core/types/worker-service-settings.type";

/** The environments a Worker deploys to, in promotion order (`dev` runs locally and binds no store). */
const DEPLOYED: readonly string[] = [
  RunwayEnvironment.Preview,
  RunwayEnvironment.Staging,
  RunwayEnvironment.Production,
];

/** The environments a root that declares none is checked for: the two every product ships. */
const DEFAULT_DEPLOYED: readonly string[] = [
  RunwayEnvironment.Staging,
  RunwayEnvironment.Production,
];

/** Whether a store's names differ between environments: a `{environment}` placeholder or any override. */
function varies(store: NonNullable<WorkerServiceSettings["secretsStore"]>): boolean {
  return (
    Object.values(store.secrets).some((name) => name.includes("{environment}")) ||
    Object.values(store.environments ?? {}).some(
      (override) => Object.keys(override?.secrets ?? {}).length > 0,
    )
  );
}

/**
 * The store secrets the root runway's Worker members bind, sorted by member, then binding, then environment in
 * promotion order.
 *
 * @param root - the root runway's targets and environments, as parsed or as read raw.
 * @param environment - the one environment to resolve the names for; omitted, every deployed environment's names.
 * @example
 * secretsStoreRequirementsOf(root);
 * // [{ member: "platform", binding: "OPS_STAFF_EMAILS", name: "ops_staff_emails" }]
 * secretsStoreRequirementsOf(root, "production");
 * // [{ member: "billing", binding: "STRIPE_KEY", name: "billing_production_stripe_key", environment: "production" }]
 */
export function secretsStoreRequirementsOf(
  root: {
    /** The root runway's targets, as parsed or as read raw; only `cloudflare-workers` is read, and validated here. */
    readonly targets?: Readonly<Record<string, unknown>> | undefined;
    /** The root runway's environments; only their keys are read, to know which environments deploy. */
    readonly environments?: Readonly<Record<string, unknown>> | undefined;
  },
  environment?: string,
): SecretsStoreRequirement[] {
  const parsed = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.safeParse(root.targets?.["cloudflare-workers"]);
  if (!parsed.success) return [];
  const declared = DEPLOYED.filter((name) => root.environments?.[name] !== undefined);
  const deployed = declared.length > 0 ? declared : DEFAULT_DEPLOYED;
  return Object.entries(parsed.data.members)
    .toSorted(([a], [b]) => a.localeCompare(b))
    .flatMap(([member, settings]) => {
      const store = settings.service?.secretsStore;
      if (store === undefined) return [];
      // One environment asked for, every deployed one when the names vary, else the shared map as written.
      let environments: readonly (string | undefined)[] = [undefined];
      if (environment !== undefined) environments = [environment];
      else if (varies(store)) environments = deployed;
      const rows = environments.flatMap((each) => {
        let bound: { binding: string; name: string }[];
        try {
          bound = secretsStoreNamesOf(store, each, member);
        } catch (error) {
          if (!(error instanceof RunwayInvalidError)) throw error;
          // Listed as written, so the preflight refuses the name rather than dropping the requirement.
          bound = Object.entries(store.secrets).map(([binding, name]) => ({ binding, name }));
        }
        return bound.map(({ binding, name }) => ({
          member,
          binding,
          name,
          ...(each === undefined ? {} : { environment: each }),
        }));
      });
      // The same name in two environments (a binding no environment renames) is required once, at its first.
      const seen = new Set<string>();
      return rows
        .filter(({ binding, name }) => {
          const key = `${binding}\u0000${name}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .toSorted((a, b) => a.binding.localeCompare(b.binding));
    });
}
