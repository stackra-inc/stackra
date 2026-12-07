/**
 * Stackra file contract:
 * Purpose: `servicePrincipalRowsOf(plan, subjects)`, the `identity.service_principals.principals` rows of each
 *          receiving member of a `ServicePrincipalPlan`: one row per accepted principal, with the subject its service
 *          account answered (`subjects`, by resource name), its `svc_` id, its key and its tenant, in key order.
 * Boundary: pure. Refuses, with a `RunwayUnresolvedError` naming the account, a principal a member accepts whose
 *           account has no subject yet: its owning repository has not run `runway principals --apply` for this
 *           environment. Rows hold no secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3); STA-3565 (`ServicePrincipalsConfig`); STA-3586.
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { ServicePrincipalPlan } from "#core/types/service-principal-plan.type";
import type { ServicePrincipalRow } from "#core/types/service-principal-row.type";

/**
 * The rows of every receiving member.
 *
 * @param plan - `servicePrincipalPlan`'s answer.
 * @param subjects - each principal's service account user id, by resource name.
 * @throws RunwayUnresolvedError when an accepted principal's account has no subject.
 * @example
 * servicePrincipalRowsOf(plan, new Map([["pay-payments", "312909075212468632"]]));
 * // { notifications: [{ subject: "312909075212468632", id: "svc_…", key: "pay.payments" }] }
 */
export function servicePrincipalRowsOf(
  plan: ServicePrincipalPlan,
  subjects: ReadonlyMap<string, string>,
): Record<string, ServicePrincipalRow[]> {
  const byResource = new Map(plan.principals.map((principal) => [principal.resource, principal]));
  const rows: Record<string, ServicePrincipalRow[]> = {};
  for (const [member, accepted] of Object.entries(plan.receivers)) {
    rows[member] = accepted
      .flatMap((resource) => {
        const principal = byResource.get(resource);
        if (principal === undefined) return [];
        const subject = subjects.get(resource);
        if (subject === undefined)
          throw new RunwayUnresolvedError(
            `${member} accepts ${principal.key}, whose service account ${principal.account} does not exist yet: run runway principals ${plan.environment} --apply in the repository that owns ${principal.key} first`,
          );
        return [
          {
            subject,
            id: principal.id,
            key: principal.key,
            ...(principal.scopeId === undefined ? {} : { scopeId: principal.scopeId }),
          },
        ];
      })
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
      .sort((left, right) => left.key.localeCompare(right.key));
  }
  return rows;
}
