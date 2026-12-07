/**
 * Stackra file contract:
 * Purpose: `SIGNUP_SETTINGS_SCHEMA`, the zod shape and defaults of the `signup` section of `IdentitySettings`
 *          (`identity.signup.*`): the sign-up mode, `open` by default (STA-3546).
 * Boundary: the stand-in for what gen writes for this section; every field has a default, so `.parse({})` gives the
 *           full defaults, equal to `SignupSettings`' initializers (tested). A mode only, never a secret or an email.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 26); ADR 0307 (rules 22 to 24); STA-3546.
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { SignupMode } from "#contracts/enums/signup-mode.enum";

/** The sign-up section's shape and defaults. */
export const SIGNUP_SETTINGS_SCHEMA = z.object({
  mode: z.enum(Enum.values(SignupMode)).default(SignupMode.Open),
});
