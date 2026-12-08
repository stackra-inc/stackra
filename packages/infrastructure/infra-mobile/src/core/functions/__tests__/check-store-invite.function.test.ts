/**
 * Stackra file contract:
 * Purpose: unit tests of `checkStoreInvite`, the invite flows' check: a Play invite turns verified when every package
 *          is reachable and stays invited with the missing ones otherwise; another scope's package is never verified
 *          (the shared publishing account); a previously verified invite that reaches nothing turns revoked; a refused
 *          Play key is the platform's error; an App Store invite waits for its key, then turns verified, and a refused
 *          scope key revokes it; another scope's invite and a revoked invite are not checked.
 * Boundary: test only; the store probe and the claims index are in-memory fixtures.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0439 (decision 8); tenancy rule; STA-3666.
 */
import { describe, expect, it } from "@stackra/testing";

import { StoreInviteRefusedError } from "#core/errors/store-invite-refused.error";
import { checkStoreInvite } from "#core/functions/check-store-invite.function";
import { recordAppStoreKey } from "#core/functions/record-app-store-key.function";
import { revokeStoreInvite } from "#core/functions/revoke-store-invite.function";

import {
  APP_STORE_INVITE,
  AT,
  claimsOf,
  PLAY_INVITE,
  probeOf,
  SCOPE,
} from "./fixtures/store-invites.fixture";

const LATER = new Date("2026-12-09T09:00:00.000Z");
const KEYED = recordAppStoreKey(
  APP_STORE_INVITE,
  { keyId: "2X9R4HXF34", vaultName: "ASC_INDIVIDUAL_KEY" },
  { scopeId: SCOPE },
);

describe("checkStoreInvite", () => {
  it("verifies a Play invite once every package is reachable", async () => {
    const probe = probeOf({ "com.acme.field": "granted", "com.acme.shop": "granted" });
    const checked = await checkStoreInvite(PLAY_INVITE, {
      scopeId: SCOPE,
      probe,
      claims: claimsOf(),
      at: AT,
    });
    expect(probe.asked).toEqual(["com.acme.field", "com.acme.shop"]);
    expect(checked).toMatchObject({
      status: "verified",
      verifiedApps: ["com.acme.field", "com.acme.shop"],
      missingApps: [],
      checkedAt: AT.toISOString(),
      verifiedAt: AT.toISOString(),
    });
  });

  it("keeps a Play invite invited and lists what is still missing", async () => {
    const checked = await checkStoreInvite(PLAY_INVITE, {
      scopeId: SCOPE,
      probe: probeOf({ "com.acme.field": "granted" }),
      claims: claimsOf(),
      at: AT,
    });
    expect(checked).toMatchObject({
      status: "invited",
      verifiedApps: ["com.acme.field"],
      missingApps: ["com.acme.shop"],
    });
  });

  it("never verifies a package another scope holds, though the shared account reaches it", async () => {
    const checked = await checkStoreInvite(PLAY_INVITE, {
      scopeId: SCOPE,
      probe: probeOf({ "com.acme.field": "granted", "com.acme.shop": "granted" }),
      claims: claimsOf({
        "google_play:com.acme.shop": "scp_other",
        "google_play:com.acme.field": SCOPE,
      }),
      at: AT,
    });
    expect(checked).toMatchObject({
      status: "invited",
      verifiedApps: ["com.acme.field"],
      claimedApps: ["com.acme.shop"],
      missingApps: [],
    });
  });

  it("revokes a verified invite that no longer reaches any app, and keeps the first verified time", async () => {
    const granted = probeOf({ "com.acme.field": "granted", "com.acme.shop": "granted" });
    const verified = await checkStoreInvite(PLAY_INVITE, {
      scopeId: SCOPE,
      probe: granted,
      claims: claimsOf(),
      at: AT,
    });
    const again = await checkStoreInvite(verified, {
      scopeId: SCOPE,
      probe: granted,
      claims: claimsOf(),
      at: LATER,
    });
    expect(again.verifiedAt).toBe(AT.toISOString());
    const removed = await checkStoreInvite(verified, {
      scopeId: SCOPE,
      probe: probeOf({}),
      claims: claimsOf(),
      at: LATER,
    });
    expect(removed).toMatchObject({
      status: "revoked",
      verifiedApps: [],
      revokedAt: LATER.toISOString(),
    });
  });

  it("raises a refused Play publishing key as the platform's fault, not the member's", async () => {
    await expect(
      checkStoreInvite(PLAY_INVITE, {
        scopeId: SCOPE,
        probe: probeOf({ "com.acme.field": "refused" }),
        claims: claimsOf(),
        at: AT,
      }),
    ).rejects.toMatchObject({ reason: "publisher_key_refused", store: "google_play" });
  });

  it("waits for the App Store key before asking the store", async () => {
    const probe = probeOf({ "com.acme.field": "granted" });
    const checked = await checkStoreInvite(APP_STORE_INVITE, {
      scopeId: SCOPE,
      probe,
      claims: claimsOf(),
      at: AT,
    });
    expect(probe.asked).toEqual([]);
    expect(checked).toMatchObject({ status: "invited", missingApps: ["com.acme.field"] });
  });

  it("verifies an App Store invite with its key, and revokes it when the store refuses the key", async () => {
    const verified = await checkStoreInvite(KEYED, {
      scopeId: SCOPE,
      probe: probeOf({ "com.acme.field": "granted" }),
      claims: claimsOf(),
      at: AT,
    });
    expect(verified).toMatchObject({ status: "verified", key: { keyId: "2X9R4HXF34" } });
    const refused = await checkStoreInvite(verified, {
      scopeId: SCOPE,
      probe: probeOf({ "com.acme.field": "refused" }),
      claims: claimsOf(),
      at: LATER,
    });
    expect(refused.status).toBe("revoked");
    expect(refused.key).toBeUndefined();
  });

  it("refuses another scope's invite and leaves a revoked one alone", async () => {
    const probe = probeOf({ "com.acme.field": "granted" });
    await expect(
      checkStoreInvite(PLAY_INVITE, { scopeId: "scp_other", probe, claims: claimsOf(), at: AT }),
    ).rejects.toBeInstanceOf(StoreInviteRefusedError);
    const revoked = revokeStoreInvite(PLAY_INVITE, { scopeId: SCOPE, at: AT });
    expect(
      await checkStoreInvite(revoked, { scopeId: SCOPE, probe, claims: claimsOf(), at: LATER }),
    ).toBe(revoked);
    expect(probe.asked).toEqual([]);
  });
});
