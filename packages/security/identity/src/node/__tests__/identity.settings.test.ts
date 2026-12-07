/**
 * Stackra file contract:
 * Purpose: unit tests of `IdentitySettings`: a settings group at the platform and the tenant level tenancy
 *          contributes, whose `signup.mode` resolves to `open` by default, takes an owner's value, is sent to clients
 *          and is lockable; and the section's shipped zod defaults equal its initializers (STA-3546).
 * Boundary: test only; resolved through `fakeSettings`, so no store runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0307 (rules 22 to 24); ADR 0323 (decision 4); STA-3546.
 */
import { kindOf } from "@stackra/container";
import { Setting, SettingScope } from "@stackra/settings";
import { fakeSettings } from "@stackra/settings/testing";
import { TenancyScopes } from "@stackra/tenancy";
import { describe, expect, it } from "@stackra/testing";

import { SignupMode } from "#contracts/enums/signup-mode.enum";
import { SIGNUP_SETTINGS_SCHEMA } from "#node/constants/signup-settings-schema.constant";
import { IdentitySettings } from "#node/identity.settings";
import { SignupSettings } from "#node/schemas/signup-settings.schema";

describe("IdentitySettings", () => {
  it("is a settings group at the platform and the tenant level", () => {
    expect(kindOf(IdentitySettings)?.options["scopes"]).toEqual([
      SettingScope.Platform,
      TenancyScopes.Tenant,
    ]);
  });

  it("resolves sign-up to open by default", async () => {
    const { signup } = await fakeSettings().get(IdentitySettings);
    expect(signup.mode).toBe(SignupMode.Open);
  });

  it("takes an owner's sign-up mode", async () => {
    const { signup } = await fakeSettings([
      [IdentitySettings, { signup: { mode: SignupMode.Waitlist } }],
    ]).get(IdentitySettings);
    expect(signup.mode).toBe(SignupMode.Waitlist);
  });

  it("sends the mode to clients and lets the platform lock it", () => {
    expect(Setting.members(SignupSettings).get("mode")).toMatchObject({
      client: true,
      lockable: true,
    });
  });

  it("ships zod defaults equal to the section's initializers", () => {
    expect(SIGNUP_SETTINGS_SCHEMA.parse({})).toEqual({ mode: new SignupSettings().mode });
    expect(SIGNUP_SETTINGS_SCHEMA.safeParse({ mode: "closed" }).success).toBe(false);
  });
});
