/**
 * Stackra file contract:
 * Purpose: `ComposeDeployPlan`, what `composeDeployOf` returns: the Compose document, the roles SQL, the secret names
 *          the secrets file must hold, and the refusals.
 * Boundary: type only; with a refusal there is no document and no SQL, so nothing is written.
 * Runtime: isomorphic
 * Governing contract: the 2026-12-04 loop 1 plan, step 10.
 */
import type { ComposeDeployDocument } from "#core/types/compose-deploy-document.type";
import type { ComposeIssue } from "#core/types/compose-issue.type";

/** One planned Compose deploy. */
export type ComposeDeployPlan = {
  /** The Compose file; absent when refused. */
  readonly document?: ComposeDeployDocument;
  /** The roles SQL the one-off `roles` service runs; absent when refused or when the group has no database. */
  readonly rolesSql?: string;
  /** Every name the secrets file must hold, sorted: Runway's database names, then the members' declared names. */
  readonly secretNames: readonly string[];
  /** Every refusal, with its code and message; empty when the plan holds. */
  readonly issues: readonly ComposeIssue[];
};
