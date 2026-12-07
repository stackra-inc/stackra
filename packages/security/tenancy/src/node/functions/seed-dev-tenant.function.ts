/**
 * Stackra file contract:
 * Purpose: `seedDevTenant(container, root, id)`, the dev tenant of `stackra dev` (STA-2829): the scope node with the
 *          workspace's dev scope id (`devSignInScope` of `@stackra/app/server`, made once by `stackra dev` and kept in
 *          `.stackra/dev-issuer.json`), at the tenant level directly under the scope root, so the dev token
 *          `stackra dev token` prints by default acts in a tenant and a `BelongsToTenant` row it writes has a tenant to
 *          own it. Without it the dev token was a platform caller, and a tenant-owned insert had no tenant.
 * Boundary: dev only: its one caller is the generated boot, and only once `devSignInUser` answers the seeded dev user,
 *           which it does only under `stackra dev`, so a deployed environment never adds a node here. Idempotent: the
 *           node is read by its id and added only when missing (`seedScopeNode` of `@stackra/scope/node`, the scope
 *           package's own writer of the tree's table), at path label `dev` under the root. The tenant level is
 *           tenancy's contribution to the tree (ADR 0327 decision 8), so the node sits at it whether or not the
 *           deployment's `ScopeConfig.levels` lists it yet. `undefined` when there is no root, no dev scope id, or no
 *           Postgres tree.
 * Runtime: node
 * Governing contract: ADR 0327 (decisions 2 and 8); ADR 0210 (decision 1: tenants are scope nodes); ADR 0206
 *                     (amendment of 2026-11-26: the dev issuer); STA-2829.
 */
import type { Container } from "@stackra/container";
import type { PublicId, ScopeRef } from "@stackra/contracts";
import { seedScopeNode } from "@stackra/scope/node";

import { TenancyScopes } from "#core/index";

/** The dev tenant's path label under the root, and so its path `platform.dev` under the default root. */
const DEV_TENANT_LABEL = "dev";

/** The dev tenant's display name. */
const DEV_TENANT_NAME = "Dev tenant";

/**
 * The dev tenant's node, added under `root` when the tree does not hold it.
 *
 * @param container - the booted container of a service run by `stackra dev`.
 * @param root - the scope root (`seedScopeRoot`), or `undefined` when the service has no Postgres tree.
 * @param id - the workspace's dev scope id (`devSignInScope`), or `undefined` when the dev set names none.
 * @returns the dev tenant's id and path, or `undefined` when there is nothing to seed.
 * @throws Error when the database cannot be reached or refuses the insert.
 * @example
 * const root = await seedScopeRoot(container);
 * await seedDevOwner(container, devUser, root, await seedDevTenant(container, root, devSignInScope(container)));
 */
export async function seedDevTenant(
  container: Pick<Container, "get" | "has">,
  root: ScopeRef | undefined,
  id: PublicId<"scp"> | undefined,
): Promise<ScopeRef | undefined> {
  if (root === undefined || id === undefined) return undefined;
  return seedScopeNode(container, root, {
    id,
    label: DEV_TENANT_LABEL,
    level: TenancyScopes.Tenant,
    name: DEV_TENANT_NAME,
  });
}
