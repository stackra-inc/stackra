/**
 * Stackra file contract:
 * Purpose: `StoreAccountStatusView`, the read model of one scope's store account for one store: its state, whether a
 *          job may publish under it, the next step and who takes it, the apps verified, missing and held elsewhere,
 *          and the times of the last check, the first verification and the revoke. What a reader outside this package
 *          (a requirements checklist, the connection UI part) needs, and nothing more.
 * Boundary: type only; ids, codes and ISO times. No e-mail, no key reference, no vault name: a reader never needs them.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); STA-3666; STA-3735 (the requirements checklist reads it through
 *                     `StoreAccountStatusReader`).
 */
import type { MobileStore } from "@stackra/integrations/contracts";

import type { StoreAccountStatus } from "#core/enums/store-account-status.enum";
import type { StoreInviteStep } from "#core/enums/store-invite-step.enum";

/** A scope's store account, as a reader sees it. */
export type StoreAccountStatusView = {
  /** The app store this view is for. */
  readonly store: MobileStore;
  /** Where the account stands. */
  readonly status: StoreAccountStatus;
  /** True only when verified: a job may publish under it. */
  readonly isUsable: boolean;
  /** The step to take next, or null when nothing is left. */
  readonly nextStep: StoreInviteStep | null;
  /** Who takes the next step, or null when nothing is left. */
  readonly nextActor: "member" | "platform" | null;
  /** The apps the last check verified for this scope. */
  readonly verifiedApps: readonly string[];
  /** The apps the last check could not reach yet. */
  readonly missingApps: readonly string[];
  /** The apps another scope holds. */
  readonly claimedApps: readonly string[];
  /** When the last check ran (ISO 8601). */
  readonly checkedAt: string | null;
  /** When it was first verified (ISO 8601). */
  readonly verifiedAt: string | null;
  /** When it was revoked (ISO 8601). */
  readonly revokedAt: string | null;
};
