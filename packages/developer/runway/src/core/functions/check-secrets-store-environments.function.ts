/**
 * Stackra file contract:
 * Purpose: `checkSecretsStoreEnvironments(root)`, the `runway validate` check that production never binds another
 *          environment's Secrets Store secrets (STA-3796). A Worker member's `service.secretsStore` block is one per
 *          member, so a map written for staging (`billing_staging_stripe_key`) would be bound by a production deploy
 *          too. Every store name a member binds in production (`secretsStoreNamesOf`: its production override, then
 *          `{environment}` replaced) is split on `_`; a part that is another environment's name (`dev`, `preview`,
 *          `staging`) is a finding at the line that set it, with the fix: `{environment}` in the name, or a
 *          `secretsStore.environments.production.secrets` override.
 * Boundary: pure; names only. Returns every failure instead of throwing, for `runway validate` to print. A root whose
 *           `targets.cloudflare-workers` block does not parse is skipped (its schema findings come from the other
 *           checks); so is a root that declares environments but not production, and a member whose kind production
 *           sends to a destination other than `cloudflare-workers`, as no production deploy binds its store there.
 *           A name that does not resolve for production is reported with the resolver's own message.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 8); ADR 0173 (names in git, values never); STA-3796.
 */
import { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";
import { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { secretsStoreNamesOf } from "#core/functions/secrets-store-names-of.function";
import type { RootRunway } from "#core/types/root-runway.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";
import type { SecretsStoreBinding } from "#core/types/secrets-store-binding.type";

/** The destination of a member the Workers target deploys. */
const WORKERS = "cloudflare-workers";

/** The environment checked: the one customers use. */
const PRODUCTION = RunwayEnvironment.Production;

/** The markers production must not bind: every other environment's name, as one `_`-separated part of a name. */
const OTHERS: readonly string[] = [
  RunwayEnvironment.Dev,
  RunwayEnvironment.Preview,
  RunwayEnvironment.Staging,
];

/**
 * Every production store name that carries another environment's marker, `[]` when none.
 *
 * @param root - the parsed root runway; only `environments` and `targets.cloudflare-workers` are read.
 * @example
 * checkSecretsStoreEnvironments(root);
 * // [{ path: "targets.cloudflare-workers.members.billing.service.secretsStore.secrets.STRIPE_KEY",
 * //    message: 'production would bind "billing_staging_stripe_key", which names staging: …' }]
 */
export function checkSecretsStoreEnvironments(
  root: Pick<RootRunway, "environments" | "targets">,
): RunwayIssue[] {
  const parsed = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.safeParse(root.targets?.["cloudflare-workers"]);
  if (!parsed.success) return [];
  // A root that declares environments without production has no production deploy to protect.
  const production = root.environments[PRODUCTION];
  if (Object.keys(root.environments).length > 0 && production === undefined) return [];
  const issues: RunwayIssue[] = [];
  for (const [member, settings] of Object.entries(parsed.data.members).toSorted(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const store = settings.service?.secretsStore;
    if (store === undefined) continue;
    // Production routes this kind elsewhere (an explicit destination): the Workers target never binds it there.
    const destination = production?.destinations?.[settings.kind];
    if (destination !== undefined && destination !== WORKERS) continue;
    let bound: SecretsStoreBinding[];
    try {
      bound = secretsStoreNamesOf(store, PRODUCTION, member);
    } catch (error) {
      if (!(error instanceof RunwayInvalidError)) throw error;
      issues.push(...error.issues);
      continue;
    }
    for (const { binding, name, path } of bound) {
      const parts = name.split("_");
      const markers = OTHERS.filter((marker) => parts.includes(marker));
      if (markers.length === 0) continue;
      // The suggested template: each marker part replaced by the placeholder, the rest of the name kept.
      const template = parts
        .map((part) => (markers.includes(part) ? "{environment}" : part))
        .join("_");
      issues.push({
        path,
        message: `production would bind "${name}", which names ${markers.join(" and ")}: write "${template}" or set secretsStore.environments.production.secrets.${binding}`,
      });
    }
  }
  return issues;
}
