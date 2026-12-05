/**
 * Stackra file contract:
 * Purpose: the props every runtime's `ApprovalCard` takes: what will run, what it will do, its input, its risk,
 *          where the approval stands, and Approve, Change (with a note) and Deny; when the approval expires, and whether
 *          the write can be undone.
 * Boundary: types only; nothing runs until the person approves (ADR 0021). The card sends nothing itself: the host
 *           answers the run with what `onApprove`, `onChange` or `onDeny` tells it. A decision is approve, change or
 *           reject (ADR 0538 decision 23): `onChange` is a reject with an edit request the model sees, so the card
 *           offers Change only when the host passes it. Past `expiresAt` the card shows the expired state and offers
 *           no button, whatever `status` says, so a stale token is never pressed.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask Tamo: AI slots in the design system); ADR 0021 (a write waits for a person);
 *                     ADR 0538 (decisions 23, 24 and 44: change, expiry and undoable).
 */
import type { ApprovalCardStatus } from "#contracts/enums/approval-card-status.enum";
import type { ApprovalCardField } from "#contracts/types/approval-card-field.type";

/** Props shared by the web and native `ApprovalCard`. */
export interface ApprovalCardContractProps {
  /** What will run, for example the action's label; defaults to the catalogue's neutral "Approval needed". */
  readonly title?: string | undefined;
  /** The call's input, in order. */
  readonly fields: readonly ApprovalCardField[];
  /** Lines that say what will happen, in order (a decision preview's `lines`); drawn above the input. */
  readonly lines?: readonly string[] | undefined;
  /** A short risk level, for example "L3"; left out, no risk is shown. */
  readonly risk?: string | undefined;
  /** Where the approval stands: only `requested` shows Approve and Deny. */
  readonly status: ApprovalCardStatus;
  /** Called when the person approves the call. */
  readonly onApprove: () => void;
  /** Called when the person denies the call. */
  readonly onDeny: () => void;
  /** True while the answer is being sent: Approve and Deny are disabled. */
  readonly isPending?: boolean | undefined;
  /** Why the call was denied, shown under a denied status. */
  readonly reason?: string | undefined;
  /**
   * Called with the person's note (trimmed, at most 2,000 characters) when they ask for a change instead of approving:
   * a reject with an edit request. Left out, the card offers no Change.
   */
  readonly onChange?: ((note: string) => void) | undefined;
  /** When the approval stops being valid: a `Date`, or an ISO 8601 string as the wire sends it (`expiresAt`). */
  readonly expiresAt?: Date | string | undefined;
  /** True when the write can be undone afterwards, false when it cannot; left out, nothing is said. */
  readonly undoable?: boolean | undefined;
}
