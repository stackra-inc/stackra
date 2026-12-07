/**
 * Stackra file contract:
 * Purpose: `ensureScopeRoot(container)`, the scope tree's root node as a service's own database holds it: the node at
 *          `ScopeConfig.root`, added at the first declared level when the tree has none yet, so a fresh database has a
 *          root that a grant can name by its real id (STA-2829). Its first caller is the generated boot under
 *          `stackra dev`: the seeded dev user's owner grant (`seedDevOwner` of `@stackra/iam`) names the node this
 *          answers, so `resolveRequestScope` keeps that grant (it reads each grant's node by id and drops a grant whose
 *          node the tree does not hold) and the dev token reaches the service's actions instead of `scope_unresolved`.
 * Boundary: idempotent: a root the tree already holds is answered as it is and never rewritten, so a restart or a
 *           deployment that provisioned its own root changes nothing. It reads and writes `scope.scope_nodes` only,
 *           through `ScopeNodeService` (the level and label rules of `add`), inside one scope session over the root's
 *           path (`Database.withScope`), because the table's row security shows and accepts a node only at or below a
 *           granted path; outside a session no node is visible, so a read there would always miss. The session's id is
 *           a stand-in minted for it: the table's policy reads the granted paths, never the id. Without a bound
 *           `Database` (a memory tree in a test) there is nothing to write and it answers `undefined`. It decides
 *           nothing about the environment: the generated boot calls it only for the dev user `devSignInUser` answers.
 * Runtime: node
 * Governing contract: ADR 0327 (decisions 2, 3 and 9: levels are data, the root's label is `ScopeConfig.root`, row
 *                     security in the database); ADR 0206 (amendment of 2026-11-26: the dev issuer); STA-2810;
 *                     STA-2829.
 */
import type { Container } from "@stackra/container";
import { mintPublicId } from "@stackra/contracts";
import type { ScopeRef } from "@stackra/contracts";
import { Database } from "@stackra/database";

import { ScopeConfig } from "#config/scope.config";
import { childLevelsOf } from "#core/functions/child-levels-of.function";
import { ScopeNodeService } from "#node/services/scope-node.service";

/**
 * The root node of the service's scope tree, added when the tree has none.
 *
 * @param container - the booted container, its database connected.
 * @returns the root's id and path, or `undefined` when the container binds no database.
 * @throws ScopeLevelInvalidError when `ScopeConfig.levels` declares no level for the root.
 * @throws Error when the database cannot be reached.
 * @example
 * // the generated boot, under `stackra dev` only
 * const devUser = devSignInUser(container);
 * if (devUser !== undefined) await seedDevOwner(container, devUser, await ensureScopeRoot(container));
 */
export async function ensureScopeRoot(
  container: Pick<Container, "get" | "has">,
): Promise<ScopeRef | undefined> {
  if (!container.has(Database)) return undefined;
  const { root, levels } = container.get(ScopeConfig);
  const nodes = container.get(ScopeNodeService);
  // The root takes the first declared level; `add` refuses (ScopeLevelInvalidError) when none is declared.
  const [level = ""] = childLevelsOf(levels);
  // A session over the root's path, so row security shows the root and accepts it; the id stands in only.
  const session: ScopeRef = { id: mintPublicId("scp"), path: root };
  return container.get(Database).withScope(session, async () => {
    const held = await nodes.findOne({ scopePath: root });
    // The display name is the label: a deployment renames its root in the console, never through this seed.
    const node = held ?? (await nodes.add({ level, label: root, name: root }));
    return { id: node.id, path: node.scopePath };
  });
}
