/**
 * Stackra file contract:
 * Purpose: `StepUpFlow`, what `useStepUpFlow` returns: whether the dialog shows, its step (choose a way, or type the
 *          code), what is running, the code typed so far, which ways are offered, the problem and the words, and the
 *          handlers each runtime wires to its buttons and fields.
 * Boundary: types only; internal to the shared React layer, which the web and native IdentityCheckDialog use.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0004 §1; STA-3799.
 */

/** A IdentityCheckDialog's state and handlers, ready to draw. */
export interface StepUpFlow {
  /** Whether the dialog shows now. */
  readonly isShown: boolean;
  /** `choose` offers the passkey and the code; `code` asks for the code that was sent. */
  readonly phase: "choose" | "code";
  /** What runs now: the passkey, sending the code, or checking it; undefined while nothing does. */
  readonly pending: "passkey" | "send" | "verify" | undefined;
  /** The code typed so far. */
  readonly code: string;
  /** Changes the code typed so far. */
  readonly setCode: (code: string) => void;
  /** True when the app offers a passkey. */
  readonly hasPasskey: boolean;
  /** True when the app offers an emailed code. */
  readonly hasCode: boolean;
  /** What went wrong, in the reader's language, or undefined. */
  readonly problem: string | undefined;
  /** The dialog's words in the reader's language. */
  readonly words: {
    readonly title: string;
    readonly passkey: string;
    readonly sendCode: string;
    readonly codeLabel: string;
    readonly codeSent: string;
    readonly resend: string;
    readonly confirm: string;
    readonly cancel: string;
  };
  /** Runs the passkey; the dialog closes once it proves the person. */
  readonly tryPasskey: () => void;
  /** Sends the code (again), then asks for it. */
  readonly sendCode: () => void;
  /** Checks a typed code; the dialog closes once it matches. */
  readonly verify: (code: string) => void;
  /** The person gives up: `onCancel`, then the dialog closes. A result that comes back later is dropped. */
  readonly cancel: () => void;
  /** Opens the dialog, for an overlay that asks to open; closing goes through `cancel`. */
  readonly open: () => void;
}
