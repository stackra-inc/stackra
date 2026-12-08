/**
 * Stackra file contract:
 * Purpose: `dataGrantTokens(spec)`, the privileges a database's declaration implies, as comparable tokens:
 *          `connect:<role>` (CONNECT on the database), `usage:<role>:<schema>` (USAGE on a schema, the extensions
 *          schema for every role) and `member:<role>:<group>` (the migrator in the owner, `hd` in `app`). It is the one
 *          statement of what each `DataRoleKind` may reach at the database and schema level; `planData` compares it with
 *          the tokens `DatabaseProvisioner.describe` reads, and the `postgres` driver turns the same kinds into SQL.
 * Boundary: pure. Table, sequence and function privileges follow from the kind through default privileges and are
 *           not tokens here (a migration creates the objects). Only the database's own roles appear, so a revoke never
 *           reaches a role Runway did not create.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 6 and 8; proposed, STA-3616).
 */
import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import type { GrantSpec } from "#core/types/grant-spec.type";

/**
 * The tokens of `spec`, sorted.
 *
 * @example
 * dataGrantTokens(spec); // ["connect:pay_production_app", "member:pay_production_hd:pay_production_app", …]
 */
export function dataGrantTokens(spec: GrantSpec): string[] {
  const tokens = new Set<string>([`connect:${spec.owner}`]);
  const group = (kind: DataRoleKind): string | undefined =>
    spec.roles.find((role) => role.kind === kind)?.role;
  for (const { role, kind, schemas } of spec.roles) {
    tokens.add(`connect:${role}`);
    for (const schema of [...(schemas ?? spec.schemas), spec.extensionsSchema])
      tokens.add(`usage:${role}:${schema}`);
    if (kind === DataRoleKind.Migrator) tokens.add(`member:${role}:${spec.owner}`);
    const app = group(DataRoleKind.App);
    if (kind === DataRoleKind.Hd && app !== undefined) tokens.add(`member:${role}:${app}`);
  }
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return [...tokens].sort();
}
