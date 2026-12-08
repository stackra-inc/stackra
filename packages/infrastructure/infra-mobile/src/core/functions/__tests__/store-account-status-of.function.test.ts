/**
 * Stackra file contract:
 * Purpose: unit tests of `storeAccountStatusOf`: no invite reads not connected with `start` next for the member; an
 *          App Store invite sent but not keyed has the platform's step next; a verified invite is usable with nothing
 *          next; a revoked one is not usable; and the view never carries the e-mail or the key reference.
 * Boundary: test only; pure apart from the in-memory probe and claims fixtures.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0439 (decision 8); STA-3666; STA-3735.
 */
import { MobileStore } from "@stackra/integrations/contracts";
import { describe, expect, it } from "@stackra/testing";

import { checkStoreInvite } from "#core/functions/check-store-invite.function";
import { markStoreInviteSent } from "#core/functions/mark-store-invite-sent.function";
import { recordAppStoreKey } from "#core/functions/record-app-store-key.function";
import { revokeStoreInvite } from "#core/functions/revoke-store-invite.function";
import { storeAccountStatusOf } from "#core/functions/store-account-status-of.function";

import { APP_STORE_INVITE, AT, claimsOf, probeOf, SCOPE } from "./fixtures/store-invites.fixture";

describe("storeAccountStatusOf", () => {
  it("reads not connected with the member's start next when there is no invite", () => {
    expect(storeAccountStatusOf(MobileStore.GooglePlay)).toEqual({
      store: "google_play",
      status: "not_connected",
      isUsable: false,
      nextStep: "start",
      nextActor: "member",
      verifiedApps: [],
      missingApps: [],
      claimedApps: [],
      checkedAt: null,
      verifiedAt: null,
      revokedAt: null,
    });
  });

  it("names the platform when its step is next", () => {
    const sent = markStoreInviteSent(APP_STORE_INVITE, { scopeId: SCOPE, at: AT });
    expect(storeAccountStatusOf(MobileStore.AppStore, sent)).toMatchObject({
      status: "invited",
      isUsable: false,
      nextStep: "asc_accept_invite",
      nextActor: "platform",
    });
  });

  it("is usable once verified and not once revoked, and never carries the e-mail or key", async () => {
    const keyed = recordAppStoreKey(
      APP_STORE_INVITE,
      { keyId: "2X9R4HXF34", vaultName: "ASC_INDIVIDUAL_KEY" },
      { scopeId: SCOPE },
    );
    const verified = await checkStoreInvite(keyed, {
      scopeId: SCOPE,
      probe: probeOf({ "com.acme.field": "granted" }),
      claims: claimsOf(),
      at: AT,
    });
    const view = storeAccountStatusOf(MobileStore.AppStore, verified);
    expect(view).toMatchObject({
      status: "verified",
      isUsable: true,
      nextStep: null,
      nextActor: null,
      verifiedApps: ["com.acme.field"],
      verifiedAt: AT.toISOString(),
    });
    expect(JSON.stringify(view)).not.toMatch(/ASC_INDIVIDUAL_KEY|2X9R4HXF34|@/);
    const revoked = revokeStoreInvite(verified, { scopeId: SCOPE, at: AT });
    expect(storeAccountStatusOf(MobileStore.AppStore, revoked)).toMatchObject({
      status: "revoked",
      isUsable: false,
      nextStep: "start",
    });
  });
});
