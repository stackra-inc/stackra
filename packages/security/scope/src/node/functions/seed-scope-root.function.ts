/**
 * Stackra file contract:
 * Purpose: `seedScopeRoot(container)`, the scope tree's root node under `stackra dev`: the node at `ScopeConfig.root`,
 *          added at the first declared level when the tree has none, so the dev owner's grant (`seedDevOwner` of
 *          `@stackra/iam`) names a node the tree holds. A served call settles its caller's grants on the tree by node
 *          id and answers only a node the tree holds (`resolveRequestScope`, STA-3274 review R2 and R3), so a grant at
 *          a root the tree did not hold was dropped and every call of the dev token was refused `scope_unresolved`.
 * Boundary: idempotent: it reads the root by its path and adds it only when missing, both in one session over the root's
 *           path (`Database.withScope`), the only session whose row security on `scope.scope_nodes` shows that row and
 *           accepts its insert. Its one caller is the generated boot, and only once `devSignInUser` of
 *           `@stackra/app/server` answers the seeded dev user, which it does only under `stackra dev`: a deployed
 *           environment never adds a node here. `undefined` when the container binds no `ScopeNodeService`,
 *           `Database` or `ScopeConfig` (a service without the Postgres tree), or the config declares no level.
 * Runtime: node
 * Governing contract: ADR 0327 (decisions 2, 3 and 7, and the amendment of 2026-12-05); ADR 0206 (amendment of
 *                     2026-11-26: the dev issuer); STA-2810; STA-3274.
 */
import type { Container } from "@stackra/container";
import { mintPublicId } from "@stackra/contracts";
import type { ScopeRef } from "@stackra/contracts";
import { Database } from "@stackra/database";

import { ScopeConfig } from "#config/scope.config";
import { childLevelsOf } from "#core/functions/child-levels-of.function";
import { ScopeNodeService } from "#node/services/scope-node.service";

/**
 * The root node of the tree, added when the tree has none.
 *
 * @param container - the booted container of a service run by `stackra dev`.
 * @returns the root's id and path, or `undefined` when the service has no Postgres tree to seed.
 * @throws Error when the database cannot be reached or refuses the insert.
 * @example
 * const devUser = devSignInUser(container);
 * if (devUser !== undefined) await seedDevOwner(container, devUser, await seedScopeRoot(container));
 */
export async function seedScopeRoot(
  container: Pick<Container, "get" | "has">,
): Promise<ScopeRef | undefined> {
  if (!container.has(ScopeNodeService) || !container.has(Database) || !container.has(ScopeConfig))
    return undefined;
  const config = container.get(ScopeConfig);
  // the root sits at the first declared level, as ScopeNodeService.add requires
  const [level] = childLevelsOf(config.levels);
  if (level === undefined) return undefined;
  const nodes = container.get(ScopeNodeService);
  // The session's id only fills the ref: the policy on scope.scope_nodes reads the session's paths.
  const session = [{ id: mintPublicId("scp"), path: config.root }];
  return container.get(Database).withScope(session, async () => {
    const node =
      (await nodes.findOne({ scopePath: config.root })) ??
      (await nodes.add({ level, label: config.root, name: config.root }));
    return { id: node.id, path: node.scopePath };
  });
}
