/**
 * Stackra file contract:
 * Purpose: `visitorSigningKeyWarnings(root)`, the `runway validate` warning of a root with deployed environments and no
 *          `vault` section (STA-3968): Runway makes `STACKRA_VISITOR_SIGNING_KEY` only through a `vault` section, so
 *          without one its value must be set by hand. `checkVisitorSigningKey` holds a root that has the section.
 * Boundary: pure; names only. A warning, not a finding: the value may come from the SOPS files a deploy decrypts,
 *           which validate does not read.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); ADR 0217 (amendment of 2026-12-09, STA-3968).
 */
import { VISITOR_SIGNING_SECRETS } from "#core/constants/visitor-signing-secrets.constant";
import { deployedEnvironmentsOf } from "#core/functions/deployed-environments-of.function";
import type { RootRunway } from "#core/types/root-runway.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";

/** The key itself: the first of `VISITOR_SIGNING_SECRETS`. */
const KEY = VISITOR_SIGNING_SECRETS[0]?.name ?? "STACKRA_VISITOR_SIGNING_KEY";

/**
 * The warning of a root with deployed environments and no `vault` section: Runway cannot make the visitor signing key,
 * so its value must be set by hand. `[]` with a `vault` section.
 *
 * @param root - the parsed root runway; only `environments` and `vault` are read.
 */
export function visitorSigningKeyWarnings(
  root: Pick<RootRunway, "environments" | "vault">,
): RunwayIssue[] {
  if (root.vault !== undefined) return [];
  const deployed = deployedEnvironmentsOf(root);
  if (deployed.length === 0) return [];
  return [
    {
      path: "vault",
      message: `${deployed.join(", ")} need ${KEY}; with no vault section Runway cannot make it, so set it by hand or add a vault section (STA-3968)`,
    },
  ];
}
