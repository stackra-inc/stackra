/**
 * Stackra file contract:
 * Purpose: unit tests of `storeInviteSteps`: the Play and App Store step lists in order, with the e-mail to copy on
 *          the invite step and the platform's two App Store steps; and the next step through each flow: start, the
 *          console, the platform's turn, the check, the missing apps, nothing once verified, start again once revoked.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0439 (decision 8); STA-3666.
 */
import { MobileStore } from "@stackra/integrations/contracts";
import { describe, expect, it } from "@stackra/testing";

import { checkStoreInvite } from "#core/functions/check-store-invite.function";
import { markStoreInviteSent } from "#core/functions/mark-store-invite-sent.function";
import { recordAppStoreKey } from "#core/functions/record-app-store-key.function";
import { revokeStoreInvite } from "#core/functions/revoke-store-invite.function";
import { storeInviteSteps } from "#core/functions/store-invite-steps.function";

import {
  APP_STORE_INVITE,
  APPLE_ACCOUNT,
  AT,
  claimsOf,
  PLAY_INVITE,
  probeOf,
  PUBLISHER,
  SCOPE,
} from "./fixtures/store-invites.fixture";

describe("storeInviteSteps", () => {
  it("lists the Play steps with the service account's e-mail to copy", () => {
    const { steps, next } = storeInviteSteps(MobileStore.GooglePlay, PLAY_INVITE);
    expect(steps.map((item) => item.step)).toEqual([
      "play_open_users",
      "play_invite_email",
      "play_grant_apps",
      "play_send_invite",
      "check_connection",
    ]);
    expect(steps[1]).toEqual({
      step: "play_invite_email",
      actor: "member",
      copy: PUBLISHER,
      isDone: false,
    });
    expect(next).toBe("play_open_users");
  });

  it("lists the App Store steps with the platform's two", () => {
    const { steps } = storeInviteSteps(MobileStore.AppStore, APP_STORE_INVITE);
    expect(steps.map((item) => [item.step, item.actor])).toEqual([
      ["asc_open_users", "member"],
      ["asc_add_app_manager", "member"],
      ["asc_grant_access", "member"],
      ["asc_send_invite", "member"],
      ["asc_accept_invite", "platform"],
      ["asc_create_key", "platform"],
      ["check_connection", "member"],
    ]);
    expect(steps[1]?.copy).toBe(APPLE_ACCOUNT);
  });

  it("starts with no invite, and starts again after a revoke", () => {
    expect(storeInviteSteps(MobileStore.GooglePlay).next).toBe("start");
    expect(storeInviteSteps(MobileStore.GooglePlay).steps[1]?.copy).toBeUndefined();
    const revoked = revokeStoreInvite(PLAY_INVITE, { scopeId: SCOPE, at: AT });
    expect(storeInviteSteps(MobileStore.GooglePlay, revoked).next).toBe("start");
  });

  it("walks the App Store flow: console, the platform's turn, the check, done", async () => {
    const sent = markStoreInviteSent(APP_STORE_INVITE, { scopeId: SCOPE, at: AT });
    expect(storeInviteSteps(MobileStore.AppStore, sent).next).toBe("asc_accept_invite");
    // A check pressed before the key exists changes nothing, so the next step stays the platform's.
    const early = await checkStoreInvite(sent, {
      scopeId: SCOPE,
      probe: probeOf({}),
      claims: claimsOf(),
      at: AT,
    });
    expect(storeInviteSteps(MobileStore.AppStore, early).next).toBe("asc_accept_invite");
    const keyed = recordAppStoreKey(
      sent,
      { keyId: "2X9R4HXF34", vaultName: "ASC_INDIVIDUAL_KEY" },
      { scopeId: SCOPE },
    );
    const view = storeInviteSteps(MobileStore.AppStore, keyed);
    expect(view.next).toBe("check_connection");
    expect(view.steps.filter((item) => item.isDone).map((item) => item.step)).toEqual([
      "asc_open_users",
      "asc_add_app_manager",
      "asc_grant_access",
      "asc_send_invite",
      "asc_accept_invite",
      "asc_create_key",
    ]);
    const missing = await checkStoreInvite(keyed, {
      scopeId: SCOPE,
      probe: probeOf({}),
      claims: claimsOf(),
      at: AT,
    });
    expect(storeInviteSteps(MobileStore.AppStore, missing).next).toBe("asc_grant_access");
    const verified = await checkStoreInvite(keyed, {
      scopeId: SCOPE,
      probe: probeOf({ "com.acme.field": "granted" }),
      claims: claimsOf(),
      at: AT,
    });
    const done = storeInviteSteps(MobileStore.AppStore, verified);
    expect(done.next).toBeNull();
    expect(done.steps.every((item) => item.isDone)).toBe(true);
  });

  it("sends a Play member back to App permissions when a check still misses apps", async () => {
    const sent = markStoreInviteSent(PLAY_INVITE, { scopeId: SCOPE, at: AT });
    expect(storeInviteSteps(MobileStore.GooglePlay, sent).next).toBe("check_connection");
    const partial = await checkStoreInvite(PLAY_INVITE, {
      scopeId: SCOPE,
      probe: probeOf({ "com.acme.field": "granted" }),
      claims: claimsOf(),
      at: AT,
    });
    const view = storeInviteSteps(MobileStore.GooglePlay, partial);
    expect(view.next).toBe("play_grant_apps");
    expect(view.steps.find((item) => item.step === "play_grant_apps")?.isDone).toBe(false);
  });
});
