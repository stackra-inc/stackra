/**
 * Stackra file contract:
 * Purpose: `SignupMode`, who may create an account: anyone (`open`), people a person admitted from the waitlist
 *          (`waitlist`), or people a person invited (`invite_only`). The value of the `identity.signup.mode` setting
 *          (STA-3546).
 * Boundary: an `Enum.of` value plus the type of the same name. The mode is data an admin changes in the dashboard
 *           (`IdentitySettings`), never a constant in code; `SignupGateService` is the one reader that decides with it.
 * Runtime: isomorphic
 * Governing contract: ADR 0231 (snake_case codes); ADR 0213 (settings); STA-3546.
 */
import { Enum } from "@stackra/contracts";

/** The sign-up modes, from the most open to the most closed. */
export const SignupMode = Enum.of({
  /** Anyone may sign up; the waitlist is closed. */
  Open: "open",
  /** People join the waitlist; only an admitted entry may sign up. */
  Waitlist: "waitlist",
  /** No waitlist: only a person an admin invited (or the host's own invitation) may sign up. */
  InviteOnly: "invite_only",
});

/** One of the codes above. */
export type SignupMode = Enum.Value<typeof SignupMode>;
