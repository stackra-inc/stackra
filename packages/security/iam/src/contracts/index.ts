/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./contracts` entry of @stackra/iam (the `PolicySource`, `PolicySnapshotStore`,
 *          `DimensionValues`, `RoleGrants` and `RolesAtNode`
 *          ports, the policy snapshot and its grants, a stored grant with its holder (`HeldGrant`), rules, field rules,
 *          break-glass grants and
 *          audiences, the shipped `Audience$` (STA-1284), `Capability` and `FieldAccess`) until `stackra gen` writes the
 *          entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. The leaf entry: it imports no other entry of this package
 *           (ADR 0294 decision 15). `ScopeRef` is @stackra/contracts', so it is not re-exported here. IAM knows no
 *           segments (ADR 0462 decision 1).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0462 (decision 1).
 */
export { AUDIENCE_SCHEMA as Audience$ } from "#contracts/constants/audience-schema.constant";
export { Capability } from "#contracts/enums/capability.enum";
export { FieldAccess } from "#contracts/enums/field-access.enum";
export { DimensionValues } from "#contracts/ports/dimension-values.port";
export { PolicySnapshotStore } from "#contracts/ports/policy-snapshot-store.port";
export { PolicySource } from "#contracts/ports/policy-source.port";
export { RoleGrants } from "#contracts/ports/role-grants.port";
export { RolesAtNode } from "#contracts/ports/roles-at-node.port";
export type { Audience } from "#contracts/types/audience.type";
export type { BreakGlassGrant } from "#contracts/types/break-glass-grant.type";
export type { DenyRule } from "#contracts/types/deny-rule.type";
export type { FieldRule } from "#contracts/types/field-rule.type";
export type { Grant } from "#contracts/types/grant.type";
export type { HeldGrant } from "#contracts/types/held-grant.type";
export type { PolicySnapshot } from "#contracts/types/policy-snapshot.type";
export type { RoleRef } from "#contracts/types/role-ref.type";
export type { VisibilityRule } from "#contracts/types/visibility-rule.type";
