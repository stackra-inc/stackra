/**
 * Stackra file contract:
 * Purpose: `seedDevOwner(container, user, root?, scope?)`, the dev role of `stackra dev` (STA-2810): it writes the
 *          workspace's seeded dev user an owner-at-root policy snapshot (`SystemRole.Owner` held at the scope root, the
 *          owner role holding the wildcard) into the bound `PolicySnapshotStore`, and, when the boot passes the dev
 *          scope (the dev tenant `seedDevTenant` of `@stackra/tenancy/node` adds, or the node `seedScopeNode` of
 *          `@stackra/scope/node` adds without tenancy; STA-2829), an owner snapshot held at that node in that node's
 *          own partition, so the dev token `stackra dev token` prints (the dev scope's by
 *          default, the platform's with `--platform`) reaches the service's actions through the production decision
 *          point instead of a 403.
 * Boundary: writes at most two snapshots for `user`: one with no tenant (the platform partition, a dev token minted
 *           with `--platform`), and one in the dev scope's partition, held at its node, never at the root, so a call in
 *           that partition acts inside the dev scope only (a service with no scope tree passes the dev scope's bare id:
 *           there the partition holds owner at the root, as nothing reads a node). Only when the container binds a
 *           `PolicySnapshotStore`; a store that already holds a snapshot for the user in a partition keeps it, so a
 *           restart or a real IAM event is never rolled back. The one exception is this seed's own snapshot, unchanged,
 *           naming another id for the node's path (a dev database seeded before the root node existed): once the node
 *           is one the tree holds, it is rewritten at the next version, since a served call drops a grant whose node
 *           the tree does not hold (STA-3274). The root is `root` when the boot passes it (`seedScopeRoot` of
 *           `@stackra/scope/node`, which adds the node to a fresh dev database), else `ScopeConfig.root` (`platform`
 *           without the scope package) with its node's id when the tree shows it, else a new id. It decides nothing
 *           about the environment: its only caller is the generated boot, which seeds only for the user `devSignInUser`
 *           of `@stackra/app/server` answers, and that answers only under `stackra dev` (`STACKRA_ENVIRONMENT=dev` from
 *           the one reader, with the dev issuer's keys), so a deployed environment never reaches it.
 * Runtime: isomorphic
 * Governing contract: ADR 0208 (decisions 1 to 4: snapshots, grants inherit downward); ADR 0132 (decision 5:
 *                     wildcards only in system roles); ADR 0206 (amendment of 2026-11-26: the dev issuer); ADR 0327
 *                     (amendment of 2026-12-05); STA-2810; STA-3274; STA-2829.
 */
import type { Container } from "@stackra/container";
import { mintPublicId, type PublicId, type ScopeRef } from "@stackra/contracts";
import { ScopeConfig } from "@stackra/scope";
import { ScopeTree } from "@stackra/scope/contracts";

import { PolicySnapshotStore } from "#contracts/index";
import type { PolicySnapshot } from "#contracts/index";
import { SystemRole } from "#core/enums/system-role.enum";

/** The scope root without the scope package's configuration. */
const DEFAULT_ROOT = "platform";

/** The dev owner's snapshot at `root`, at `version`: owner held there, the owner role holding everything. */
function devOwnerSnapshot(root: ScopeRef, version: number): PolicySnapshot {
  return Object.freeze({
    version,
    grants: Object.freeze([Object.freeze({ role: SystemRole.Owner, scope: root })]),
    roles: Object.freeze({ [SystemRole.Owner]: Object.freeze(["*"]) }),
    denies: Object.freeze([]),
    visibility: Object.freeze([]),
  });
}

/**
 * Whether `held` is exactly this seed's snapshot, at a root id that is not `root`'s node: one owner grant at `root`'s
 * path under another id, the owner role holding only the wildcard, and no deny, visibility, field or break-glass rule.
 * Any other snapshot (a real IAM event's, or one a developer changed) is never rewritten.
 */
function isStaleSeed(held: PolicySnapshot, root: ScopeRef): boolean {
  const [grant, ...others] = held.grants;
  const [role, ...otherRoles] = Object.entries(held.roles);
  const [key, permissions = []] = role ?? [];
  return (
    others.length === 0 &&
    grant?.role === SystemRole.Owner &&
    grant.scope.path === root.path &&
    grant.scope.id !== root.id &&
    otherRoles.length === 0 &&
    key === SystemRole.Owner &&
    permissions.length === 1 &&
    permissions[0] === "*" &&
    held.denies.length === 0 &&
    held.visibility.length === 0 &&
    (held.fields ?? []).length === 0 &&
    (held.breakGlass ?? []).length === 0
  );
}

/**
 * The root at `ScopeConfig.root`, and whether it is a node the tree shows (else a new id stands in for it). Only for a
 * boot that passes no root: this read runs outside any scope session, where a Postgres tree under row security shows
 * no node, so a service with the Postgres tree gets its root from `seedScopeRoot` instead.
 */
async function rootOf(container: Container): Promise<{ root: ScopeRef; known: boolean }> {
  const path = container.has(ScopeConfig) ? container.get(ScopeConfig).root : DEFAULT_ROOT;
  const node = container.has(ScopeTree) ? await container.get(ScopeTree).byPath(path) : undefined;
  // A tree that shows no root node: a grant is matched by its path, so a new id stands in for it.
  return node === undefined
    ? { root: { id: mintPublicId("scp"), path }, known: false }
    : { root: { id: node.id, path: node.path }, known: true };
}

/**
 * Writes the seed's owner snapshot at `at` in `partition` (none: the platform's), unless one is held that is not a
 * stale seed.
 */
async function seedOwnerAt(
  store: PolicySnapshotStore,
  user: PublicId<"usr">,
  at: { readonly root: ScopeRef; readonly known: boolean },
  partition?: PublicId,
): Promise<boolean> {
  const held = await store.read(user, partition);
  // Only a node the tree holds can show a held seed to be stale; a stand-in id never rewrites one.
  if (held !== undefined && !(at.known && isStaleSeed(held, at.root))) return false;
  return store.write(user, devOwnerSnapshot(at.root, (held?.version ?? 0) + 1), partition);
}

/**
 * Gives `user` owner at the scope root and, when given, at the dev scope in its own partition.
 * @param container - the booted container.
 * @param user - the seeded dev user, from `devSignInUser`.
 * @param root - the root node, when the boot seeded it (`seedScopeRoot`); read from the tree otherwise.
 * @param scope - the dev scope's node, when the boot seeded it (`seedDevTenant`, `seedScopeNode`), or its bare id
 *                (`devSignInScope`) in a service with no scope tree; its partition is its id.
 * @returns whether a snapshot was written: false with no store bound, or with each one already held and not a stale
 *          seed.
 * @throws Error when the store or the tree cannot be reached.
 * @example
 * const user = devSignInUser(container);
 * if (user !== undefined) {
 *   const root = await seedScopeRoot(container);
 *   await seedDevOwner(container, user, root, await seedDevTenant(container, root, devSignInScope(container)));
 * }
 */
export async function seedDevOwner(
  container: Container,
  user: PublicId<"usr">,
  root?: ScopeRef,
  scope?: ScopeRef | PublicId<"scp">,
): Promise<boolean> {
  if (!container.has(PolicySnapshotStore)) return false;
  const store = container.get(PolicySnapshotStore);
  const top = root === undefined ? await rootOf(container) : { root, known: true };
  const platform = await seedOwnerAt(store, user, top);
  if (scope === undefined) return platform;
  // The dev scope's own partition, read under the caller's scope id: owner at its node; a bare id (a service with no
  // scope tree, where the dev scope is a partition only) holds owner at the root there.
  const own =
    typeof scope === "string"
      ? await seedOwnerAt(store, user, top, scope)
      : await seedOwnerAt(store, user, { root: scope, known: true }, scope.id);
  return platform || own;
}
