/**
 * Stackra file contract:
 * Purpose: `SignupSettings`, the `signup` section of `IdentitySettings`: `identity.signup.mode`, who may create an
 *          account (`open`, `waitlist` or `invite_only`), editable in the dashboard per platform and per tenant
 *          (STA-3546).
 * Boundary: a section schema, one level deep; its defaults are the initializers below and equal
 *           `SIGNUP_SETTINGS_SCHEMA`'s. The mode is sent to clients (`client: true`) so a sign-up screen can offer the
 *           waitlist instead of the form, and is lockable so the platform can pin it for every tenant below. It
 *           registers its schema when the module loads (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 16 and 20); ADR 0307 (rules 22 to 24); ADR 0213; STA-3546.
 */
import { Setting } from "@stackra/settings";
import { registerSchemas, Schema } from "@stackra/validation";

import { SignupMode } from "#contracts/enums/signup-mode.enum";
import { SIGNUP_SETTINGS_SCHEMA } from "#node/constants/signup-settings-schema.constant";

/**
 * The sign-up gate's settings.
 *
 * @example
 * const { signup } = await settings.get(IdentitySettings);
 * if (signup.mode === SignupMode.Waitlist) showWaitlistForm();
 */
export class SignupSettings extends Schema {
  /** Who may create an account: anyone, admitted waitlist entries, or invited people only. */
  @Setting({
    client: true,
    lockable: true,
  })
  mode: SignupMode = SignupMode.Open;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[SignupSettings, SIGNUP_SETTINGS_SCHEMA]]);
