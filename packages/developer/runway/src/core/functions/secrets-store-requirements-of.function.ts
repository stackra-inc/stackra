/**
 * Stackra file contract:
 * Purpose: `secretsStoreRequirementsOf(root)`, every Secrets Store secret the root runway's Worker members bind
 *          (`targets.cloudflare-workers.members.<key>.service.secretsStore.secrets`, binding to store secret name):
 *          the required list a vault to Secrets Store sync checks before it runs (`checkSecretsStoreSync`).
 * Boundary: pure; names only. A root with no Workers target, or whose target does not parse, requires nothing here:
 *           `runway validate` reports a broken target, this function never guesses at one.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 8); STA-3698.
 */
import { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";
import type { SecretsStoreRequirement } from "#core/types/secrets-store-requirement.type";

/**
 * The store secrets the root runway's Worker members bind, sorted by member then binding.
 *
 * @example
 * secretsStoreRequirementsOf(root);
 * // [{ member: "platform", binding: "OPS_STAFF_EMAILS", name: "ops_staff_emails" }]
 */
export function secretsStoreRequirementsOf(root: {
  /** The root runway's targets, as parsed or as read raw; only `cloudflare-workers` is read, and validated here. */
  readonly targets?: Readonly<Record<string, unknown>> | undefined;
}): SecretsStoreRequirement[] {
  const parsed = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.safeParse(root.targets?.["cloudflare-workers"]);
  if (!parsed.success) return [];
  return Object.entries(parsed.data.members)
    .toSorted(([a], [b]) => a.localeCompare(b))
    .flatMap(([member, settings]) =>
      Object.entries(settings.service?.secretsStore?.secrets ?? {})
        .toSorted(([a], [b]) => a.localeCompare(b))
        .map(([binding, name]) => ({ member, binding, name })),
    );
}
