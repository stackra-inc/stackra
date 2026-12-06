/**
 * Stackra file contract:
 * Purpose: `SCOPE_FROM_TOKEN_CODEMOD`, 0.34.0: a served call takes its scope from the verified caller; `ChainScopeResolverDriver`'s
 *          constructor and the served-call options change.
 * Boundary: data only; a note with the manual step (`stackra gen` runs last in every upgrade).
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145; changeset scope-from-token (6add9b1).
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** A served call takes its scope from the verified caller. */
export const SCOPE_FROM_TOKEN_CODEMOD: UpgradeCodemod = {
  id: "scope-from-token",
  version: "0.34.0",
  title:
    "A served call takes its scope from the verified caller; ChainScopeResolverDriver is rebuilt",
  note: "Every served call resolves its scope inside the caller's grants, and a requested X-Scope-Path that does not resolve to exactly that node is refused 403 scope_unresolved instead of being dropped: a client clears its stored selection on that refusal and reads the new Stackra-Scope answer header. A host override of ChainScopeResolverDriver changes its constructor to (tree: ScopeTree, granted: GrantedScopes, config: ScopeConfig), calls super(tree, granted, config), builds each extra step from those ports, and reads four steps from super.steps() (header, claim, grant, root); tenancy's step is redundant unless the claim step is overridden. A hand-written serveGuardedCall or serveTypedCall caller passes its container and spreads the served options into the pipeline call. A host that overrides CorsConfig.allowedHeaders adds x-scope-path.",
  source: "6add9b1, STA-3274, ADR 0327",
};
