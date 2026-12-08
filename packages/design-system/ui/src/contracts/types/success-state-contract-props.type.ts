/**
 * Stackra file contract:
 * Purpose: `SuccessStateContractProps`, the props every runtime's `SuccessState` takes: the last step of a drawer or a
 *          wizard, saying what was done, the counts, the failures with their reasons, what happens next and links to
 *          the new records, closing itself after a countdown only when nothing failed.
 * Boundary: types only. The countdown is text, never motion; it runs only with `onFinish` and no failure.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API on web and native); STA-3747 (plan S4, owner approval 2026-12-08).
 */
import type { ReactNode } from "react";

import type { HeadingLevel } from "#contracts/enums/heading-level.enum";
import type { SuccessCounts } from "#contracts/types/success-counts.type";
import type { SuccessFailure } from "#contracts/types/success-failure.type";
import type { SuccessLink } from "#contracts/types/success-link.type";

/** Props shared by the web and native `SuccessState`. */
export interface SuccessStateContractProps {
  /** What was done, as a sentence: "12 contacts imported". */
  readonly title: ReactNode;
  /** The heading level of `title`. Defaults to 3, under a drawer's or a page's level-2 title. */
  readonly headingLevel?: HeadingLevel | undefined;
  /** What the step counted: created, updated, skipped and failed, shown in that order (only the ones given). */
  readonly counts?: SuccessCounts | undefined;
  /** Other words for the counts, such as "Invited" for `created`. */
  readonly countLabels?: Partial<Record<keyof SuccessCounts, string>> | undefined;
  /** Each failure with its reason; they stay on screen, and any failure keeps the step open. */
  readonly failures?: readonly SuccessFailure[] | undefined;
  /** What happens next, in one or two plain sentences. */
  readonly next?: ReactNode;
  /** Links to the records the step made; keep it to a handful. */
  readonly links?: readonly SuccessLink[] | undefined;
  /** The step's own follow-ups below the rest, such as a "Send the invitations now" button. */
  readonly children?: ReactNode;
  /** Closes the step (the drawer's or wizard's Finish). Without it there is no countdown. */
  readonly onFinish?: (() => void) | undefined;
  /**
   * How long the step waits before it closes itself when nothing failed, in seconds. Defaults to 10; 0 keeps it open
   * (the step has something left to read). A press or a key anywhere in the step, or Keep open, stops it for good.
   */
  readonly closeAfterSeconds?: number | undefined;
}
