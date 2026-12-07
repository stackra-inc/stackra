/**
 * Stackra file contract:
 * Purpose: `WaitlistStatus`, where one waitlist entry stands: still waiting, or admitted (by an admin from the list,
 *          or invited directly) and so allowed to sign up while sign-up is gated (STA-3546).
 * Boundary: an `Enum.of` value plus the type of the same name; the `status` column of `identity.waitlist_entries`.
 *           An entry moves only from `waiting` to `admitted`, through `WaitlistService`; nothing moves it back.
 * Runtime: isomorphic
 * Governing contract: ADR 0231 (snake_case codes); STA-3546.
 */
import { Enum } from "@stackra/contracts";

/** The two states of a waitlist entry, in the order an entry moves through them. */
export const WaitlistStatus = Enum.of({
  /** On the list; may not sign up yet while sign-up is gated. */
  Waiting: "waiting",
  /** Let in: may sign up in the `waitlist` and the `invite_only` modes. */
  Admitted: "admitted",
});

/** One of the codes above. */
export type WaitlistStatus = Enum.Value<typeof WaitlistStatus>;
