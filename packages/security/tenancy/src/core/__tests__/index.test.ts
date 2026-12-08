/**
 * Stackra file contract:
 * Purpose: pins the exports of the `.` entry of @stackra/tenancy: the switcher, the tenant level and its alias, the
 *          resolver step, the cron scopes driver, the tenant id check and the refusals, the placement map (stackra-310); no `TenantMembership` (it is `./react`'s) and nothing
 *          server-only.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 15); ADR 0327 (decisions 7 and 8).
 */
import { describe, expect, it } from "@stackra/testing";

import * as core from "#core/index";
import { TENANT_SCOPE_LEVEL } from "#core/constants/tenant-scope-level.constant";
import { TenancyCronScopesDriver } from "#core/drivers/tenancy-cron-scopes.driver";
import { TenantScopeResolverDriver } from "#core/drivers/tenant-scope-resolver.driver";
import { TenancyScopes } from "#core/enums/tenancy-scopes.enum";
import { TenantRequiredError } from "#core/errors/tenant-required.error";
import { isTenantId } from "#core/functions/is-tenant-id.function";
import { TenantSwitcher } from "#core/services/tenant-switcher.service";
import { TenantTokenService } from "#core/services/tenant-token.service";
import { TenantBillingContacts } from "#core/ports/tenant-billing-contacts.port";

describe("@stackra/tenancy", () => {
  it("exports exactly the switcher, sandboxes, shares, the level data, the drivers, the check and the refusals", () => {
    expect(Object.keys(core).sort()).toEqual([
      "CloudflareCustomHostnamesDriver",
      "CustomHostnameInvalidError",
      "CustomHostnameState",
      "CustomHostnameTakenError",
      "CustomHostnames",
      "CustomHostnamesConfig",
      "CustomHostnamesConfig$",
      "CustomHostnamesOptions",
      "CustomHostnamesUnavailableError",
      "DnsTxtRecordPurpose",
      "ExternalRoleNotAllowedError",
      "LastOwnerRefusedError",
      "MemoryCustomHostnamesDriver",
      "MemorySandboxTenantsDriver",
      "MemoryTenantBillingContactsDriver",
      "MemoryTenantDataKeyStoreDriver",
      "MemoryTenantDirectoryDriver",
      "MemoryTenantPlacementDriver",
      "MemoryTenantSharesDriver",
      "MemoryTenantTokensDriver",
      "RegionGuardDriver",
      "RegionMismatchError",
      "RevokedCopy",
      "SandboxNotFoundError",
      "SandboxTenantService",
      "SandboxTenants",
      "ShareStatus",
      "ShareTransitionInvalidError",
      "TENANT_SCOPE_ALIAS",
      "TENANT_SCOPE_LEVEL",
      "TenancyCronScopesDriver",
      "TenancyScopes",
      "TenantBillingContacts",
      "TenantDataKeyMinted",
      "TenantDirectory",
      "TenantEnvironment",
      "TenantKeysConfig",
      "TenantKeysConfig$",
      "TenantKeysOptions",
      "TenantMembersConfig",
      "TenantMembersConfig$",
      "TenantMembersOptions",
      "TenantMembershipMissingError",
      "TenantPlacement",
      "TenantPlacementConnectionResolverDriver",
      "TenantRequiredError",
      "TenantScopeMismatchError",
      "TenantScopeOwnershipDriver",
      "TenantScopeResolverDriver",
      "TenantScopeUnresolvedError",
      "TenantShareService",
      "TenantShares",
      "TenantStoresConfig",
      "TenantStoresConfig$",
      "TenantStoresOptions",
      "TenantSwitchRefusedError",
      "TenantSwitcher",
      "TenantTokenService",
      "TenantTokens",
      "TlsVersion",
      "TransferCheck",
      "TransferRefusedError",
      "customHostnameRequest",
      "customHostnameState",
      "isTenantId",
      "revocationPlan",
      "tenantOf",
    ]);
  });

  it("re-exports the declaring files' symbols", () => {
    expect(core.TenantSwitcher).toBe(TenantSwitcher);
    expect(core.TENANT_SCOPE_LEVEL).toBe(TENANT_SCOPE_LEVEL);
    expect(core.TenantScopeResolverDriver).toBe(TenantScopeResolverDriver);
    expect(core.TenancyCronScopesDriver).toBe(TenancyCronScopesDriver);
    expect(core.TenancyScopes).toBe(TenancyScopes);
    expect(core.TenantRequiredError).toBe(TenantRequiredError);
    expect(core.isTenantId).toBe(isTenantId);
    expect(core.TenantTokenService).toBe(TenantTokenService);
    expect(core.TenantBillingContacts).toBe(TenantBillingContacts);
  });
});
