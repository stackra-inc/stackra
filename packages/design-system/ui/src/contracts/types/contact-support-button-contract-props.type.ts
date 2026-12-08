/**
 * Stackra file contract:
 * Purpose: the props every runtime's `ContactSupportButton` takes: the conversation already open (if any), the button's
 *          look and the send handler. The button opens a small dialog (a sheet on native) with a message field.
 * Boundary: types only; sending only calls `onSend`, which the host wires to the support route. The words are the
 *           `ui::requirements.support_*` catalogue keys.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3735.
 */
import type { ButtonVariant } from "#contracts/enums/button-variant.enum";

/** Props shared by the web and native `ContactSupportButton`. */
export interface ContactSupportButtonContractProps {
  /** The support conversation already open about this subject, or null. */
  readonly conversationId?: string | null | undefined;
  /** The button's look. Defaults to `secondary`: support is never the screen's main action. */
  readonly variant?: ButtonVariant | undefined;
  /** True to refuse the press. */
  readonly isDisabled?: boolean | undefined;
  /**
   * Called with the message. It resolves with the support conversation's id (a string) when the host has it; the
   * dialog then says the conversation is open, and any other value is ignored. A rejection keeps the dialog open with
   * the failure in the catalogue's words.
   */
  readonly onSend: (message: string) => Promise<unknown>;
}
