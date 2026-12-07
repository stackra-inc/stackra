/**
 * Stackra file contract:
 * Purpose: `IdentitySettings`, the identity settings an admin tunes without a deploy, resolved through the settings
 *          cascade (the platform, then the tenant level tenancy contributes): the sign-up gate's mode
 *          (`identity.signup.mode`, STA-3546).
 * Boundary: the module's one settings group; its key is the package key (`identity`) and each field is a setting
 *           named by its path. A field typed by a schema class is a section, one level deep, whose defaults are the
 *           section class's initializers. The platform row governs the product's own sign-up (no tenant yet); a
 *           tenant's row governs sign-up into that tenant (its customers). Code reads the resolved group with
 *           `SettingsReader#get(IdentitySettings)`; only `SignupGateService` and the waitlist join decide with it.
 *           Never a secret; deploy-time values (the provider, the BFF) stay `IdentityConfig` and `BffConfig`. It
 *           registers its schema when the module loads (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 13, 16 and 20); ADR 0307 (rules 22 to 24); ADR 0213; ADR 0323 (decision 4);
 *                     STA-3546.
 */
import { SettingScope, Settings } from "@stackra/settings";
import { TenancyScopes } from "@stackra/tenancy";
import { registerSchemas } from "@stackra/validation";
import { z } from "zod";

import { SIGNUP_SETTINGS_SCHEMA } from "#node/constants/signup-settings-schema.constant";
import type { SignupSettings } from "#node/schemas/signup-settings.schema";
// Loaded for its schema registration, which a type-only import would drop.
import "#node/schemas/signup-settings.schema";

/**
 * The platform scope holds the defaults below; a tenant overrides what the platform did not lock.
 *
 * @example
 * const { signup } = await this.settings.get(IdentitySettings);
 */
export class IdentitySettings extends Settings({
  scopes: [SettingScope.Platform, TenancyScopes.Tenant],
}) {
  /** The sign-up gate: open, waitlist or invitation only; `open` until an admin changes it. */
  signup!: SignupSettings;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    IdentitySettings,
    z.object({
      signup: SIGNUP_SETTINGS_SCHEMA.default(() => SIGNUP_SETTINGS_SCHEMA.parse({})),
    }),
  ],
]);
