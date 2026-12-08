/**
 * Stackra file contract:
 * Purpose: unit tests of `recordAppStoreKey`: the platform's individual key is recorded by id and vault name only and
 *          the invite stays invited; a second different key, a Play invite, another scope's invite, a revoked invite
 *          and a malformed key id or vault name are refused.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0439 (decision 8); ADR 0173; STA-3666.
 */
import { describe, expect, it } from "@stackra/testing";

import { MobileInfraInvalidError } from "#core/errors/mobile-infra-invalid.error";
import { recordAppStoreKey } from "#core/functions/record-app-store-key.function";
import { revokeStoreInvite } from "#core/functions/revoke-store-invite.function";

import { APP_STORE_INVITE, AT, PLAY_INVITE, SCOPE } from "./fixtures/store-invites.fixture";

const KEY = { keyId: "2X9R4HXF34", vaultName: "ASC_INDIVIDUAL_KEY" } as const;

describe("recordAppStoreKey", () => {
  it("records the key by id and vault name, and leaves the invite to the check", () => {
    const keyed = recordAppStoreKey(APP_STORE_INVITE, KEY, { scopeId: SCOPE });
    expect(keyed.key).toEqual(KEY);
    expect(keyed.status).toBe("invited");
    expect(JSON.stringify(keyed)).not.toContain("BEGIN PRIVATE KEY");
  });

  it("refuses a second, different key so no sealed key is orphaned", () => {
    const keyed = recordAppStoreKey(APP_STORE_INVITE, KEY, { scopeId: SCOPE });
    expect(recordAppStoreKey(keyed, KEY, { scopeId: SCOPE }).key).toEqual(KEY);
    expect(() =>
      recordAppStoreKey(keyed, { ...KEY, keyId: "ZZZZZZZZZZ" }, { scopeId: SCOPE }),
    ).toThrow(expect.objectContaining({ reason: "key_recorded" }));
  });

  it("refuses a Play invite, another scope's invite and a revoked one", () => {
    expect(() => recordAppStoreKey(PLAY_INVITE, KEY, { scopeId: SCOPE })).toThrow(
      expect.objectContaining({ reason: "wrong_store" }),
    );
    expect(() => recordAppStoreKey(APP_STORE_INVITE, KEY, { scopeId: "scp_other" })).toThrow(
      expect.objectContaining({ reason: "scope_mismatch" }),
    );
    const revoked = revokeStoreInvite(APP_STORE_INVITE, { scopeId: SCOPE, at: AT });
    expect(() => recordAppStoreKey(revoked, KEY, { scopeId: SCOPE })).toThrow(
      expect.objectContaining({ reason: "revoked" }),
    );
  });

  it("names a malformed key id and vault name", () => {
    let caught: unknown;
    try {
      recordAppStoreKey(
        APP_STORE_INVITE,
        { keyId: "abc", vaultName: "asc-key" },
        { scopeId: SCOPE },
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(MobileInfraInvalidError);
    expect((caught as MobileInfraInvalidError).issues.map((issue) => issue.path)).toEqual([
      "keyId",
      "vaultName",
    ]);
  });
});
