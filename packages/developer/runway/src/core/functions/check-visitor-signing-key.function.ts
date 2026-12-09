/**
 * Stackra file contract:
 * Purpose: `checkVisitorSigningKey(root)`, the `runway validate` check that every deployed environment (preview,
 *          staging, production) gets the visitor signing key `STACKRA_VISITOR_SIGNING_KEY` (STA-3968). With a `vault`
 *          section Runway makes the key and its rotation slot in every environment (`vaultLayoutOf` adds them unless
 *          the section declares them), so the finding is a declaration whose `environments` list leaves a deployed
 *          environment out (the section's schema already refuses an entry with no source). A root with no `vault`
 *          section cannot have the key made; `visitorSigningKeyWarnings` names that for the operator to set the value.
 * Boundary: pure; names only. Returns every finding instead of throwing, for `runway validate` to print. The deployed
 *           environments are the ones the root declares besides `dev`; a root that declares none deploys production.
 *           The key is no rate-limit key: an anonymous caller is limited by its network address with it or without
 *           it (ADR 0217 amendment of 2026-12-09); without it every anonymous call is a new visitor and a guest's
 *           records (a cart) do not follow it.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09: Runway provisions the vault); ADR 0217 (amendment of
 *                     2026-12-09, STA-3968); STA-2025.
 */
import { VISITOR_SIGNING_SECRETS } from "#core/constants/visitor-signing-secrets.constant";
import { deployedEnvironmentsOf } from "#core/functions/deployed-environments-of.function";
import type { RootRunway } from "#core/types/root-runway.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";

/** The key itself: the first of `VISITOR_SIGNING_SECRETS`. */
const KEY = VISITOR_SIGNING_SECRETS[0]?.name ?? "STACKRA_VISITOR_SIGNING_KEY";

/**
 * Every deployed environment the `vault` section leaves the visitor signing key out of, `[]` when none (or when the
 * root has no `vault` section: `visitorSigningKeyWarnings` names that).
 *
 * @param root - the parsed root runway; only `environments` and `vault` are read.
 * @example
 * checkVisitorSigningKey(root);
 * // [{ path: "vault.secrets.STACKRA_VISITOR_SIGNING_KEY.environments", message: "production has no …" }]
 */
export function checkVisitorSigningKey(
  root: Pick<RootRunway, "environments" | "vault">,
): RunwayIssue[] {
  const entry = root.vault?.secrets?.[KEY];
  if (root.vault === undefined || entry === undefined) return [];
  const issues: RunwayIssue[] = [];
  const path = `vault.secrets.${KEY}`;
  const missing = deployedEnvironmentsOf(root).filter(
    (environment) =>
      entry.environments !== undefined && !entry.environments.includes(environment as never),
  );
  if (missing.length > 0)
    issues.push({
      path: `${path}.environments`,
      message: `${missing.join(", ")} would deploy without ${KEY}, so every anonymous call there is a new visitor: add ${missing.length === 1 ? "it" : "them"} to the list or drop the list`,
    });
  return issues;
}
