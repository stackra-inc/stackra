/**
 * Stackra file contract:
 * Purpose: `StoreAccountStep`, one step a `StoreAccountConnection` lists: its code, who takes it, the value the member
 *          copies for it (the e-mail to invite) and whether it is done. The shape of `StoreInviteStepItem` in
 *          `@stackra/infra-mobile`, so an app passes `storeInviteSteps(...).steps` straight in.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3666.
 */
import type { StoreAccountStepCode } from "#contracts/enums/store-account-step-code.enum";

/** One step of a store-account invite. */
export interface StoreAccountStep {
  /** The step; its words come from the catalogue. */
  readonly step: StoreAccountStepCode;
  /** Who takes it: the member in the store's console, or the platform. */
  readonly actor: "member" | "platform";
  /** A value the member copies for this step, shown with a copy button. */
  readonly copy?: string | undefined;
  /** True once the step is behind the member. */
  readonly isDone: boolean;
}
