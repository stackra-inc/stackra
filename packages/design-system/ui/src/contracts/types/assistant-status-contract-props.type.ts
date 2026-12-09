/**
 * Stackra file contract:
 * Purpose: the props every runtime's `AssistantStatusLine` takes: the one working, Stop, Try again and error line every assistant part
 *          shows.
 * Boundary: types only; it draws nothing while idle or ready.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system).
 */
import type { AssistantStatus } from "#contracts/enums/assistant-status.enum";

/** Props shared by the web and native `AssistantStatusLine`. */
export interface AssistantStatusContractProps {
  /** The task's state. */
  readonly status: AssistantStatus;
  /** Shown while working, with Stop. */
  readonly onStop?: (() => void) | undefined;
  /** Shown on error, with Try again. */
  readonly onRetry?: (() => void) | undefined;
  /** The error's words; defaults to the catalogue's. */
  readonly errorMessage?: string | undefined;
  /** The working words; defaults to "Working…". */
  readonly workingLabel?: string | undefined;
}
