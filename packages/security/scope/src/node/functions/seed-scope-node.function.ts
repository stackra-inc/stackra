/**
 * Stackra file contract:
 * Purpose: `seedScopeNode(container, parent, node)`, one named node of the scope tree under `stackra dev`: the node
 *          with `node.id` directly under `parent` (the root `seedScopeRoot` answers), added at `node.level` (by default
 *          the first level `ScopeConfig.levels` allows under the parent's) with the path label `node.label` when the
 *          tree does not hold it, so a dev token that names that id acts in a node the tree holds (STA-2829: the dev
 *          scope `stackra dev token` acts in by default; `seedDevTenant` of `@stackra/tenancy/node` adds it at the
 *          tenant level, and a service without tenancy at the default level).
 * Boundary: idempotent: it reads the node by its id and adds it only when missing, both in one session over the
 *           parent's path (`Database.withScope`), whose row security on `scope.scope_nodes` shows the parent's subtree
 *           and accepts a row inside it. The id is the caller's (the workspace's dev scope, derived by `stackra dev`
 *           and named in the dev issuer's key set), so the node keeps it across restarts and database resets. When
 *           another node already holds the label's path (a dev database kept after the workspace's dev sign-in was made
 *           again), the label takes the id's last eight characters as a suffix instead of failing on the unique path
 *           index. A held node at another level than the one the caller names (a dev database seeded before the service
 *           ran tenancy) is moved to that level, its id and path kept. A level named by the caller is not checked
 *           against `ScopeNodeService.add`'s declared-level rule: the caller that names one adds a level another
 *           package contributes (tenancy's tenant level, ADR 0327 decision 8), which a deployment's
 *           `ScopeConfig.levels` may not list. Its callers are the generated boot, and only once `devSignInUser` of
 *           `@stackra/app/server` answers the seeded dev user, which it does only under `stackra dev`: a deployed
 *           environment never adds a node here. `undefined` when there is no parent or no id (the dev set names no dev
 *           scope), the container binds no `ScopeNodeService` or `Database` (a service without the Postgres tree), or
 *           no level is named and none is allowed under the parent's.
 * Runtime: node
 * Governing contract: ADR 0327 (decisions 2, 3, 7 and 8); ADR 0206 (amendment of 2026-11-26: the dev issuer);
 *                     STA-2829.
 */
import type { Container } from "@stackra/container";
import type { PublicId, ScopeRef } from "@stackra/contracts";
import { Database } from "@stackra/database";

import { ScopeConfig } from "#config/scope.config";
import { childLevelsOf, isScopePath, ScopeLabelInvalidError } from "#core/index";
import { ScopeNodeService } from "#node/services/scope-node.service";

/** The node to seed: its id, its path label under the parent, its level key and its display name. */
interface SeededNode {
  /** The node's `scp_` id, kept across restarts; `undefined` seeds nothing. */
  readonly id: PublicId<"scp"> | undefined;
  /** One path label (`dev`). */
  readonly label: string;
  /** The level's key; by default the first level `ScopeConfig.levels` allows under the parent's. */
  readonly level?: string;
  /** The display name. */
  readonly name: string;
}

/**
 * The node with `node.id` under `parent`, added when the tree does not hold it.
 *
 * @param container - the booted container of a service run by `stackra dev`.
 * @param parent - the node to add it under: the root `seedScopeRoot` answers, or `undefined` for none.
 * @param node - the node's id, label, level and name.
 * @returns the node's id and path, or `undefined` when there is no parent, no id, no level or no Postgres tree.
 * @throws ScopeLabelInvalidError when the label is not one path label.
 * @throws Error when the database cannot be reached or refuses the insert.
 * @example
 * const root = await seedScopeRoot(container);
 * await seedScopeNode(container, root, { id: devSignInScope(container), label: "dev", name: "Dev scope" });
 */
export async function seedScopeNode(
  container: Pick<Container, "get" | "has">,
  parent: ScopeRef | undefined,
  node: SeededNode,
): Promise<ScopeRef | undefined> {
  const { id } = node;
  if (parent === undefined || id === undefined) return undefined;
  if (!container.has(ScopeNodeService) || !container.has(Database)) return undefined;
  if (!isScopePath(node.label) || node.label.includes("."))
    throw ScopeLabelInvalidError.create({ label: node.label });
  const nodes = container.get(ScopeNodeService);
  const levels = container.has(ScopeConfig) ? container.get(ScopeConfig).levels : [];
  return container.get(Database).withScope(parent, async () => {
    const held = await nodes.findOne({ id });
    // a held node at another level than the one named (a dev database seeded before the service ran tenancy) takes
    // the named level, or the caller's check of that level (the tenant's) would refuse every call
    if (held !== null && node.level !== undefined && held.level !== node.level)
      await nodes.update({ id }, { level: node.level });
    if (held !== null) return { id: held.id, path: held.scopePath };
    // the named level, else the first the declared levels allow under the parent's
    const above = node.level === undefined ? await nodes.findOne({ id: parent.id }) : null;
    const level =
      node.level ?? (above === null ? undefined : childLevelsOf(levels, above.level)[0]);
    if (level === undefined) return undefined;
    const path = `${parent.path}.${node.label}`;
    // the label's path held by another node: a suffix of the id keeps this node apart, never a unique-index failure
    const taken = (await nodes.findOne({ scopePath: path })) !== null;
    const scopePath = taken ? `${path}_${id.slice(-8).toLowerCase()}` : path;
    const added = await nodes.insert({ id, level, name: node.name, scopePath });
    return { id: added.id, path: added.scopePath };
  });
}
