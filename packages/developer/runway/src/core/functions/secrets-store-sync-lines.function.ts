/**
 * Stackra file contract:
 * Purpose: `secretsStoreSyncLines(report)`, the findings of a vault to Secrets Store sync preflight
 *          (`checkSecretsStoreSync`) one per line, for a log or an error: each invalid name quoted (so a trailing dot
 *          or space shows) with the rule, then each missing store secret with the member and binding that need it
 *          (and the environment, when the member's names differ by environment: STA-3796).
 * Boundary: pure; names only, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 8); STA-3698; STA-3796.
 */
import { SECRETS_STORE_NAME_RULE } from "#core/constants/secrets-store-name-rule.constant";
import type { SecretsStoreSyncReport } from "#core/types/secrets-store-sync-report.type";

/**
 * The findings of `report`, one line each, names only; empty when the report is `ok`.
 *
 * @example
 * secretsStoreSyncLines(report);
 * // ['invalid name "ops_staff_emails.": lower-case letters, …', "missing ops_staff_emails: platform binds it as …"]
 */
export function secretsStoreSyncLines(report: SecretsStoreSyncReport): string[] {
  return [
    ...report.invalid.map(
      (name) =>
        `invalid name ${JSON.stringify(name)}: ${SECRETS_STORE_NAME_RULE}; rename it in the vault`,
    ),
    ...report.missing.map(
      (entry) =>
        `missing ${entry.name}: ${entry.member} binds it as ${entry.binding}${entry.environment === undefined ? "" : ` in ${entry.environment}`}, and the vault does not hold it; add it to the vault`,
    ),
  ];
}
