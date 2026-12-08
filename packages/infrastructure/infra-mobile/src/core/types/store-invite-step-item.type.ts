/**
 * Stackra file contract:
 * Purpose: `StoreInviteStepItem`, one step of an invite as `storeInviteSteps` lists it: its code, who takes it (the
 *          member or the platform), the value the member copies for it (an e-mail), and whether it is done.
 * Boundary: type only; the connection UI part renders it with its own words.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); STA-3666.
 */
import type { StoreInviteStep } from "#core/enums/store-invite-step.enum";

/** One step of a store-account invite. */
export type StoreInviteStepItem = {
  /** The step code, which the UI turns into words. */
  readonly step: StoreInviteStep;
  /** Who takes it: the member in the store's console, or the platform. */
  readonly actor: "member" | "platform";
  /** The value the member copies for this step, when it has one. */
  readonly copy?: string | undefined;
  /** True once the invite shows the step is behind it. */
  readonly isDone: boolean;
};
