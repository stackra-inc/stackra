/**
 * Stackra file contract:
 * Purpose: `secretsStoreNamesOf(store, environment, member)`, the Secrets Store secret names a Worker member binds in
 *          one environment (STA-3796). The `service.secretsStore` block is one per member, while staging and production
 *          must bind their own store secrets; so each name is resolved per environment: the environment's override
 *          (`secretsStore.environments.<env>.secrets.<binding>`) wins over the shared map (`secretsStore.secrets`), and
 *          `{environment}` in the name is replaced by the environment (`billing_{environment}_stripe_key` is
 *          `billing_production_stripe_key` in production). A map with neither resolves to itself in every
 *          environment, exactly as before.
 * Boundary: pure; names only, never a value. Refuses, with one `RunwayInvalidError` naming every setting, a name that
 *           needs an environment when none is given and a rendered name that breaks the store's rule
 *           (`SECRETS_STORE_NAME_PATTERN`). The deploy (`renderWorkerBindings`), the sync preflight
 *           (`secretsStoreRequirementsOf`) and `runway validate` (`checkSecretsStoreEnvironments`) all read the names
 *           through it, so the three never disagree.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 8); ADR 0173 (names in git, values never); STA-3796.
 */
import { SECRETS_STORE_NAME_PATTERN } from "#core/constants/secrets-store-name-pattern.constant";
import { SECRETS_STORE_NAME_RULE } from "#core/constants/secrets-store-name-rule.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import type { RunwayIssue } from "#core/types/runway-issue.type";
import type { SecretsStoreBinding } from "#core/types/secrets-store-binding.type";
import type { WorkerServiceSettings } from "#core/types/worker-service-settings.type";

/** The placeholder replaced by the deploy's environment. */
const ENVIRONMENT = "{environment}";

/** A member's parsed `service.secretsStore` block. */
type SecretsStore = NonNullable<WorkerServiceSettings["secretsStore"]>;

/**
 * The store secrets `member` binds in `environment`, in the order of `secretsStore.secrets`.
 *
 * @param store - the member's parsed `service.secretsStore` block.
 * @param environment - the deploy's environment (`production`); `undefined` only where no name needs one (no
 *        `{environment}`, and no override is read).
 * @param member - the runway member key, for the paths.
 * @throws RunwayInvalidError naming every name that needs an environment none was given for, and every rendered name
 *         that breaks `SECRETS_STORE_NAME_PATTERN` (an environment key with a dash, say).
 * @example
 * secretsStoreNamesOf(
 *   {
 *     storeId: "STORE_ID",
 *     secrets: { STRIPE_KEY: "billing_{environment}_stripe_key", OPS: "ops_emails" },
 *     environments: { production: { secrets: { OPS: "ops_emails_live" } } },
 *   },
 *   "production",
 *   "billing",
 * );
 * // [{ binding: "STRIPE_KEY", name: "billing_production_stripe_key", path: "….secretsStore.secrets.STRIPE_KEY" },
 * //  { binding: "OPS", name: "ops_emails_live", path: "….secretsStore.environments.production.secrets.OPS" }]
 */
export function secretsStoreNamesOf(
  store: SecretsStore,
  environment: string | undefined,
  member: string,
): SecretsStoreBinding[] {
  const at = `targets.cloudflare-workers.members.${member}.service.secretsStore`;
  // The override maps by environment, read by string: the deploy's environment arrives as one.
  const byEnvironment: Readonly<
    Record<string, { readonly secrets: Readonly<Record<string, string>> } | undefined>
  > = store.environments ?? {};
  const overrides = environment === undefined ? {} : (byEnvironment[environment]?.secrets ?? {});
  const issues: RunwayIssue[] = [];
  const bound = Object.entries(store.secrets).map(([binding, shared]) => {
    const override = overrides[binding];
    const template = override ?? shared;
    const path =
      override === undefined
        ? `${at}.secrets.${binding}`
        : `${at}.environments.${environment}.secrets.${binding}`;
    if (template.includes(ENVIRONMENT) && (environment === undefined || environment === "")) {
      issues.push({
        path,
        message: `"${template}" names {environment}: resolve the store names for one environment`,
      });
      return { binding, name: template, path };
    }
    const name = template.replaceAll(ENVIRONMENT, environment ?? "");
    // The schema checked the template; the environment it was rendered with is checked here.
    if (!SECRETS_STORE_NAME_PATTERN.test(name))
      issues.push({
        path,
        message: `"${name}" is not a Secrets Store name: ${SECRETS_STORE_NAME_RULE}`,
      });
    return { binding, name, path };
  });
  if (issues.length > 0) throw new RunwayInvalidError("runway.yaml", issues);
  return bound;
}
