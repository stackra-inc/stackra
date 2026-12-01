/**
 * Stackra file contract:
 * Purpose: `seedDevOwner(container, user)`, the dev role of `stackra dev` (STA-2810): it writes the workspace's seeded
 *          dev user an owner-at-root policy snapshot (`SystemRole.Owner` held at the scope root, the owner role holding
 *          the wildcard) into the bound `PolicySnapshotStore`, so the dev token `stackra dev token` prints reaches the
 *          service's actions through the production decision point instead of a 403.
 * Boundary: writes one snapshot, version 1, for `user` with no tenant (a dev token minted without `--scope`), and only
 *           when the container binds a `PolicySnapshotStore`; a store that already holds a snapshot for the user keeps
 *           it (`write` keeps only a higher version), so a restart or a real IAM event is never rolled back. The root is
 *           `ScopeConfig.root` (`platform` without the scope package) and its node's id when the tree has it. It
 *           decides nothing about the environment: its only caller is the generated boot, which seeds only for the user
 *           `devSignInUser` of `@stackra/app/server` answers, and that answers only under `stackra dev`
 *           (`STACKRA_ENVIRONMENT=dev` from the one reader, with the dev issuer's keys), so a deployed environment never
 *           reaches it.
 * Runtime: isomorphic
 * Governing contract: ADR 0208 (decisions 1 to 4: snapshots, grants inherit downward); ADR 0132 (decision 5:
 *                     wildcards only in system roles); ADR 0206 (amendment of 2026-11-26: the dev issuer); STA-2810.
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

/** The dev owner's snapshot at `root`: owner held there, the owner role holding everything. */
function devOwnerSnapshot(root: ScopeRef): PolicySnapshot {
  return Object.freeze({
    version: 1,
    grants: Object.freeze([Object.freeze({ role: SystemRole.Owner, scope: root })]),
    roles: Object.freeze({ [SystemRole.Owner]: Object.freeze(["*"]) }),
    denies: Object.freeze([]),
    visibility: Object.freeze([]),
  });
}

/**
 * Gives `user` owner at the scope root in the container's snapshot store.
 * @param container - the booted container.
 * @param user - the seeded dev user, from `devSignInUser`.
 * @returns whether a snapshot was written: false with no store bound or one already held.
 * @throws Error when the store or the tree cannot be reached.
 * @example
 * const user = devSignInUser(container);
 * if (user !== undefined) await seedDevOwner(container, user);
 */
export async function seedDevOwner(container: Container, user: PublicId<"usr">): Promise<boolean> {
  if (!container.has(PolicySnapshotStore)) return false;
  const path = container.has(ScopeConfig) ? container.get(ScopeConfig).root : DEFAULT_ROOT;
  const node = container.has(ScopeTree) ? await container.get(ScopeTree).byPath(path) : undefined;
  // A fresh dev database has no root node yet; a grant is matched by its path, so a new id stands in for it.
  const root: ScopeRef =
    node === undefined ? { id: mintPublicId("scp"), path } : { id: node.id, path: node.path };
  return container.get(PolicySnapshotStore).write(user, devOwnerSnapshot(root));
}
