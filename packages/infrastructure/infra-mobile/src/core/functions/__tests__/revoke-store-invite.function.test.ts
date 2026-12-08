/**
 * Stackra file contract:
 * Purpose: unit tests of `revokeStoreInvite`: Disconnect turns an invite revoked, drops its verified apps, keeps the
 *          key reference for the caller's clean-up and the first revoke time when repeated, and refuses another
 *          scope's invite.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0439 (decision 8); STA-3666.
 */
import { describe, expect, it } from "@stackra/testing";

import { recordAppStoreKey } from "#core/functions/record-app-store-key.function";
import { revokeStoreInvite } from "#core/functions/revoke-store-invite.function";

import { APP_STORE_INVITE, AT, SCOPE } from "./fixtures/store-invites.fixture";

describe("revokeStoreInvite", () => {
  it("revokes, forgetting the verified apps and keeping the key to clean up", () => {
    const keyed = recordAppStoreKey(
      APP_STORE_INVITE,
      { keyId: "2X9R4HXF34", vaultName: "ASC_INDIVIDUAL_KEY" },
      { scopeId: SCOPE },
    );
    const revoked = revokeStoreInvite(keyed, { scopeId: SCOPE, at: AT });
    expect(revoked).toMatchObject({
      status: "revoked",
      verifiedApps: [],
      missingApps: ["com.acme.field"],
      revokedAt: AT.toISOString(),
    });
    expect(revoked.key).toEqual({ keyId: "2X9R4HXF34", vaultName: "ASC_INDIVIDUAL_KEY" });
    expect(revokeStoreInvite(revoked, { scopeId: SCOPE, at: new Date() })).toBe(revoked);
  });

  it("refuses another scope's invite", () => {
    expect(() => revokeStoreInvite(APP_STORE_INVITE, { scopeId: "scp_other", at: AT })).toThrow(
      expect.objectContaining({ reason: "scope_mismatch" }),
    );
  });
});
