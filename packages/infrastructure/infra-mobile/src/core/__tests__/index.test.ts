/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `.` entry: the plan builder, the store-account resolver, its owner-step enum
 *          and its error, the App Store Connect and Google Play Connection kinds with their Integrations and
 *          `storeConnectionsOf`, and the invite-first store-account flows (STA-3666) are exported, nothing else is
 *          (`configKeyOf` stays internal), the entry loads without Pulumi, and the public types resolve.
 * Boundary: test only; imports the stand-in barrel through its `#core` alias.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decision 15); ADR 0439.
 */
import type { AppRunway, RootRunway } from "@stackra/runway";
import type { MobileApp, MobileStoreAccount } from "@stackra/runway/node";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import * as mobile from "#core/index";
import type {
  MobileIdentity,
  MobileInfraPlan,
  MobileOwnerStep,
  MobileOwnerTask,
  MobileReleaseEnvironment,
  StoreConnection,
} from "#core/index";

describe("@stackra/infra-mobile", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(mobile).sort()).toEqual([
      "AppStoreConnectConnection",
      "AppStoreConnectIntegration",
      "GooglePlayConnection",
      "GooglePlayIntegration",
      "InfraMobileConfig",
      "InfraMobileConfig$",
      "MobileHealthIndicatorDriver",
      "MobileInfraInvalidError",
      "MobileOwnerStep",
      "StoreAccountStatus",
      "StoreInviteRefusedError",
      "StoreInviteStep",
      "checkStoreInvite",
      "markStoreInviteSent",
      "mobileInfraPlan",
      "playServiceAccountEmail",
      "recordAppStoreKey",
      "revokeStoreInvite",
      "storeAccountStatusOf",
      "storeAccountsOf",
      "storeConnectionsOf",
      "storeInviteOf",
      "storeInviteSteps",
    ]);
  });

  it("types the plan builder", () => {
    expectTypeOf(mobile.mobileInfraPlan).parameters.toEqualTypeOf<
      [root: RootRunway, app: AppRunway, identity: MobileIdentity]
    >();
    expectTypeOf(mobile.mobileInfraPlan).returns.toEqualTypeOf<MobileInfraPlan>();
    expectTypeOf(mobile.storeAccountsOf).parameters.toEqualTypeOf<
      [app: MobileApp, connected?: readonly StoreConnection[] | undefined]
    >();
    expectTypeOf(mobile.storeAccountsOf).returns.toEqualTypeOf<readonly MobileStoreAccount[]>();
  });

  it("resolves the public types", () => {
    expectTypeOf<MobileInfraPlan["environments"]>().toEqualTypeOf<
      readonly MobileReleaseEnvironment[]
    >();
    expectTypeOf<MobileInfraPlan["ownerTasks"]>().toEqualTypeOf<readonly MobileOwnerTask[]>();
    expectTypeOf<MobileOwnerTask["step"]>().toEqualTypeOf<MobileOwnerStep>();
  });
});
