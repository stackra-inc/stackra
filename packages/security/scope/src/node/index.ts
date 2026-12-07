/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./node` entry of @stackra/scope (the `ScopeNode` model, its service, the Postgres
 *          `ScopeTree` driver, the `ScopeMoved` event, the tree depth entitlement, `resolveRequestScope` with its
 *          ports type, how a transport resolves a request's scope inside the caller's grants, `seedScopeRoot`, the
 *          root node the generated boot adds under `stackra dev`, and `seedScopeNode`, the named dev node it adds under
 *          that root, STA-2829) until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Server only: it reaches MikroORM through @stackra/database. The
 *           migration is found by its path, as every migration is, so it is not re-exported.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); ADR 0327 (decision 10); the STA-347 stand-in barrel decision.
 */
export { ScopeDepthEntitlement } from "#node/access/scope-depth.entitlement";
export { PostgresScopeTreeDriver } from "#node/drivers/postgres-scope-tree.driver";
export { ScopeMoved } from "#node/events/scope-moved.event";
export { resolveRequestScope } from "#node/functions/resolve-request-scope.function";
export { seedScopeNode } from "#node/functions/seed-scope-node.function";
export { seedScopeRoot } from "#node/functions/seed-scope-root.function";
export { RepathOnScopeMovedListener } from "#node/listeners/repath-on-scope-moved.listener";
export { ScopeNode } from "#node/models/scope-node.model";
export { ScopeNodeService } from "#node/services/scope-node.service";
export type { RequestScopePorts } from "#node/types/request-scope-ports.type";
// The entity list gen writes for the module, which a hosting service registers (STA-1793).
export { SCOPE_ENTITIES } from "#node/entities.gen";
