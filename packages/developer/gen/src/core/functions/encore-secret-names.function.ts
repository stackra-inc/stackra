/**
 * Stackra file contract:
 * Purpose: `encoreSecretNames`, the `@Secret` names of a service that reads its secrets from Encore (runway selects
 *          `config.secrets.store: encore` for at least one environment), each of which gets an Encore `secret()`
 *          (`emitEncoreSecrets`): the `secret` rows of its manifest `env` section (`envOf`), its own configuration's
 *          and every hosted package's, the events signing key included.
 * Boundary: pure; names only, sorted and once each. None for a member that is not a service, and none for a service
 *           whose secrets come from another store: Encore refuses to deploy while a declared secret is unset, so a
 *           secret is declared only where the `encore` store reads it. An integration's or connection's `@Secret` is a
 *           tenant credential, not an environment secret, so `envOf` lists none of them.
 * Runtime: isomorphic
 * Governing contract: ADR 0173 (amendment 2026-11-04: every secret name declared once); ADR 0124 (Encore is
 *                     generated); ADR 0296; STA-2935.
 */
import { envOf } from "#core/functions/env-of.function";
import { runwaySelects } from "#core/functions/runway-selects.function";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The secret names a service reads from Encore.
 *
 * @example
 * encoreSecretNames(ir); // ["STACKRA_EVENTS_SIGNING_KEY", "STRIPE_SECRET_KEY"] with runway `config.secrets.store: encore`
 */
export function encoreSecretNames(ir: MemberIR): string[] {
  if (!runwaySelects(ir, "config.secrets", "store", "encore")) return [];
  const names = new Set<string>();
  for (const row of envOf(ir))
    if (row["kind"] === "secret" && typeof row["name"] === "string") names.add(row["name"]);
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return [...names].sort();
}
