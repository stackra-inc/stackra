/**
 * Stackra file contract:
 * Purpose: `seedDevOwner(container, user, root?)`, the dev role of `stackra dev` (STA-2810): it writes the workspace's
 *          seeded dev user an owner-at-root policy snapshot (`SystemRole.Owner` held at the scope root, the owner role
 *          holding the wildcard) into the bound `PolicySnapshotStore`, so the dev token `stackra dev token` prints
 *          reaches the service's actions through the production decision point instead of a 403.
 * Boundary: writes one snapshot for `user` with no tenant (a dev token minted without `--scope`), and only when the
 *           container binds a `PolicySnapshotStore`; a store that already holds a snapshot for the user keeps it
 *           (`write` keeps only a higher version), so a restart or a real IAM event is never rolled back. The one
 *           exception is this seed's own earlier snapshot naming the root by an id the tree does not hold (written
 *           before `root` was passed): it is replaced by the next version with the real id, so a dev database made by
 *           an older boot recovers on restart (STA-2829). It is replaced only by a node the tree holds (passed, or
 *           shown by the tree), never by a stand-in id, so a boot that finds no node leaves the held snapshot as it is
 *           instead of rewriting it with a new id and a higher version on every restart. The root is `root` when the
 *           caller passes it (the generated boot passes the node `ensureScopeRoot` of `@stackra/scope/node` stored,
 *           STA-2829); otherwise `ScopeConfig.root` (`platform` without the scope package) and its node's id when the
 *           tree shows it, else a new id. Only the real node's id makes the grant usable: `resolveRequestScope` reads
 *           each grant's node by id and drops a grant whose node the tree does not hold, which refused every dev call
 *           with `scope_unresolved`.
 *           It decides nothing about the environment: its only caller is the generated boot, which seeds only for the
 *           user `devSignInUser` of `@stackra/app/server` answers, and that answers only under `stackra dev`
 *           (`STACKRA_ENVIRONMENT=dev` from the one reader, with the dev issuer's keys), so a deployed environment never
 *           reaches it.
 * Runtime: isomorphic
 * Governing contract: ADR 0208 (decisions 1 to 4: snapshots, grants inherit downward); ADR 0132 (decision 5:
 *                     wildcards only in system roles); ADR 0206 (amendment of 2026-11-26: the dev issuer); ADR 0327
 *                     (its amendment of 2026-12-05: grants settled against the tree); STA-2810; STA-2829.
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
 * Whether `held` is this seed's own snapshot naming `root`'s path by another id: one owner grant at that path and the
 * owner role holding only the wildcard. A snapshot an IAM event wrote never has exactly this shape by accident, and if
 * it did, the replacement grants the same role at the same path.
 */
function isStaleDevOwner(held: PolicySnapshot, root: ScopeRef): boolean {
  const [grant, ...others] = held.grants;
  const owner = held.roles[SystemRole.Owner] ?? [];
  return (
    grant !== undefined &&
    others.length === 0 &&
    grant.role === SystemRole.Owner &&
    grant.scope.path === root.path &&
    grant.scope.id !== root.id &&
    owner.length === 1 &&
    owner[0] === "*"
  );
}

/**
 * The root the snapshot names when the caller passes none: the configured root, by the tree's id when it shows one.
 * `node` is false when no node was shown and the id is a stand-in minted for this call, which differs on every boot.
 */
async function configuredRoot(container: Container): Promise<{ ref: ScopeRef; node: boolean }> {
  const path = container.has(ScopeConfig) ? container.get(ScopeConfig).root : DEFAULT_ROOT;
  const node = container.has(ScopeTree) ? await container.get(ScopeTree).byPath(path) : undefined;
  // No node shown: the grant still names the path, but a resolver that settles grants by id drops it (pass `root`).
  return node === undefined
    ? { ref: { id: mintPublicId("scp"), path }, node: false }
    : { ref: { id: node.id, path: node.path }, node: true };
}

/**
 * Gives `user` owner at the scope root in the container's snapshot store.
 * @param container - the booted container.
 * @param user - the seeded dev user, from `devSignInUser`.
 * @param root - the root node as the service's tree stores it (`ensureScopeRoot`); read from the configuration and
 *               the tree when absent.
 * @returns whether a snapshot was written: false with no store bound or one already held.
 * @throws Error when the store or the tree cannot be reached.
 * @example
 * const user = devSignInUser(container);
 * if (user !== undefined) await seedDevOwner(container, user, await ensureScopeRoot(container));
 */
export async function seedDevOwner(
  container: Container,
  user: PublicId<"usr">,
  root?: ScopeRef,
): Promise<boolean> {
  if (!container.has(PolicySnapshotStore)) return false;
  const { ref: at, node } =
    root === undefined ? await configuredRoot(container) : { ref: root, node: true };
  const store = container.get(PolicySnapshotStore);
  const held = await store.read(user);
  // Version 1 never replaces a held snapshot; the next version replaces only this seed's own stale one, and only with a
  // node the tree holds: a stand-in id is minted anew on each boot, so replacing with it would rewrite the snapshot and
  // raise its version on every restart while still naming no node.
  const version = held !== undefined && node && isStaleDevOwner(held, at) ? held.version + 1 : 1;
  return store.write(user, devOwnerSnapshot(at, version));
}
