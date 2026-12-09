/**
 * Stackra file contract:
 * Purpose: `composeSecretNamesOf(facts, memberSecrets)`, every name the Compose target's secrets file must hold (loop
 *          1 step 10, STA-3273): Runway's own two database names when the group has a database (the superuser and the
 *          app role passwords), then each name the group's member runways declare, sorted, each once. The migration
 *          role's password is not kept in the file: `up` makes one for each run (round 7).
 * Boundary: pure; names only (ADR 0173). The declared names are the members' `secrets` lists, never the code's: a
 *           secret the code reads but no member declares is refused by `composeDeployOf`, not added here.
 * Runtime: isomorphic
 * Governing contract: ADR 0296 (decision 1: members declare secret names); ADR 0173; loop 1 plan, step 10.
 */
import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import type { ComposeBuildFacts } from "#core/types/compose-build-facts.type";

/**
 * The secrets file's names, in order.
 *
 * @param facts - the group's build facts (only whether it has a database is read).
 * @param memberSecrets - the names the group's member runways declare.
 * @example
 * composeSecretNamesOf(facts, ["STACKRA_AUTH_SIGNING_KEY"]);
 * // ["STACKRA_DB_ADMIN_PASSWORD", "STACKRA_DB_APP_PASSWORD", "STACKRA_AUTH_SIGNING_KEY"]
 */
export function composeSecretNamesOf(
  facts: Pick<ComposeBuildFacts, "databases">,
  memberSecrets: readonly string[],
): string[] {
  const { admin, app } = COMPOSE_DEPLOY.databaseSecrets;
  // The migration role's password is not one: `up` makes it for each run and never writes it down (round 7).
  const own: readonly string[] = facts.databases.length > 0 ? [admin, app] : [];
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy made here, which nothing else holds
  const declared = [...new Set(memberSecrets)].filter((name) => !own.includes(name)).sort();
  return [...own, ...declared];
}
