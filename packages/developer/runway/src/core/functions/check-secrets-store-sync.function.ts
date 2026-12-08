/**
 * Stackra file contract:
 * Purpose: `checkSecretsStoreSync({ required, vault })`, the preflight of a vault to Secrets Store sync: every name
 *          the vault would sync and every name a Worker binds must match `SECRETS_STORE_NAME_PATTERN`, and every
 *          required store secret (the runways' `secretsStore.secrets`, see `secretsStoreRequirementsOf`) must be in
 *          the vault. `secretsStoreSyncLines(report)` prints the findings.
 * Boundary: pure; names only, never a value (the vault is passed as a list of names). The preflight decides; the
 *           caller stops the sync before anything is written when `ok` is false (STA-3698: a trailing dot and a
 *           missing secret broke the Tanel launch sync without naming either).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 8); ADR 0173 (names in git, values never); STA-3698.
 */
import { SECRETS_STORE_NAME_PATTERN } from "#core/constants/secrets-store-name-pattern.constant";
import type { SecretsStoreRequirement } from "#core/types/secrets-store-requirement.type";
import type { SecretsStoreSyncReport } from "#core/types/secrets-store-sync-report.type";

/**
 * The preflight report of one sync.
 *
 * @param input.required - the store secrets the Worker members bind (`secretsStoreRequirementsOf`).
 * @param input.vault - the names the vault folder holds (and would sync), names only.
 * @example
 * checkSecretsStoreSync({
 *   required: [{ member: "platform", binding: "OPS_STAFF_EMAILS", name: "ops_staff_emails" }],
 *   vault: ["ops_staff_emails.", "Review_Code"],
 * });
 * // { ok: false, invalid: ["Review_Code", "ops_staff_emails."], missing: [{ member: "platform", … }] }
 */
export function checkSecretsStoreSync(input: {
  readonly required: readonly SecretsStoreRequirement[];
  readonly vault: readonly string[];
}): SecretsStoreSyncReport {
  const held = new Set(input.vault);
  // A name is judged wherever it appears: in the vault (it would be synced) and in a runway (it would be bound).
  const invalid = [...new Set([...input.vault, ...input.required.map((entry) => entry.name)])]
    .filter((name) => !SECRETS_STORE_NAME_PATTERN.test(name))
    .toSorted();
  const missing = input.required
    .filter((entry) => !held.has(entry.name))
    .toSorted((a, b) => a.name.localeCompare(b.name) || a.member.localeCompare(b.member));
  return { ok: invalid.length === 0 && missing.length === 0, invalid, missing };
}
