/**
 * Stackra file contract:
 * Purpose: unit tests of `storeInviteOf`: a Play and an App Store invite start `invited` with every app missing; each
 *          store checks its own identity and app id shapes; an empty scope, member or app list and a repeated app are
 *          refused with their paths.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0439 (decision 8); STA-3666.
 */
import { MobileStore } from "@stackra/integrations/contracts";
import { describe, expect, it } from "@stackra/testing";

import { MobileInfraInvalidError } from "#core/errors/mobile-infra-invalid.error";
import { storeInviteOf } from "#core/functions/store-invite-of.function";

import {
  APP_STORE_INVITE,
  APPLE_ACCOUNT,
  AT,
  PLAY_INVITE,
  PUBLISHER,
} from "./fixtures/store-invites.fixture";

/** The paths `storeInviteOf` refuses for `request`. */
function refusedPaths(request: Parameters<typeof storeInviteOf>[0]): readonly string[] {
  try {
    storeInviteOf(request);
  } catch (error) {
    if (error instanceof MobileInfraInvalidError) return error.issues.map((issue) => issue.path);
    throw error;
  }
  return [];
}

describe("storeInviteOf", () => {
  it("starts a Play invite with every package missing", () => {
    expect(PLAY_INVITE).toEqual({
      store: "google_play",
      scopeId: "scp_acme",
      status: "invited",
      inviteEmail: PUBLISHER,
      apps: ["com.acme.field", "com.acme.shop"],
      verifiedApps: [],
      missingApps: ["com.acme.field", "com.acme.shop"],
      claimedApps: [],
      addedBy: "usr_sara",
      invitedAt: "2026-12-08T09:00:00.000Z",
    });
  });

  it("starts an App Store invite for the publishing Apple Account", () => {
    expect(APP_STORE_INVITE).toMatchObject({
      store: "app_store",
      status: "invited",
      inviteEmail: APPLE_ACCOUNT,
      missingApps: ["com.acme.field"],
    });
  });

  it("refuses a Play invite to anything but a service account, and a bad package name", () => {
    expect(
      refusedPaths({
        store: MobileStore.GooglePlay,
        scopeId: "scp_acme",
        inviteEmail: APPLE_ACCOUNT,
        apps: ["com.acme.field", "1bad"],
        addedBy: "usr_sara",
        at: AT,
      }),
    ).toEqual(["inviteEmail", "apps.1"]);
  });

  it("refuses an App Store bundle id of the wrong shape and an app named twice", () => {
    expect(
      refusedPaths({
        store: MobileStore.AppStore,
        scopeId: "scp_acme",
        inviteEmail: APPLE_ACCOUNT,
        apps: ["com.acme.field", "com.acme.field", "no_dots"],
        addedBy: "usr_sara",
        at: AT,
      }),
    ).toEqual(["apps.1", "apps.2"]);
  });

  it("refuses an empty scope, member and app list", () => {
    expect(
      refusedPaths({
        store: MobileStore.AppStore,
        scopeId: " ",
        inviteEmail: "not-an-email",
        apps: [],
        addedBy: "",
        at: AT,
      }),
    ).toEqual(["scopeId", "addedBy", "inviteEmail", "apps"]);
  });
});
