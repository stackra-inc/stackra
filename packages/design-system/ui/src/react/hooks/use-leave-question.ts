/**
 * Stackra file contract:
 * Purpose: `useLeaveQuestion(confirmLeave, confirm)`, how a record pager asks about unsaved edits: the caller's own
 *          question when it gives one, else "Discard unsaved changes?" through the runtime's `ConfirmationProvider`,
 *          else nothing (and a dirty record then does not move).
 * Boundary: internal, in the shared React layer; each runtime passes the `confirm` of its own provider, so this file
 *           imports no web or native context. The words come from the `ui` catalogue.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); ADR 0312 (one confirmation); STA-3747 (plan S4, owner
 *          approval 2026-12-08: moving asks first when there are unsaved edits).
 */
import type { ConfirmFunction } from "#contracts/types/confirm-function.type";
import { RECORD_PAGER_KEYS } from "#core/constants/record-pager-keys.constant";
import { useUiText } from "#react/hooks/use-ui-text";

/** The record pager's keys. */
const K = RECORD_PAGER_KEYS.ui.record_pager;

/**
 * The question to ask before unsaved edits are dropped.
 *
 * @param confirmLeave - the caller's own question, if any; it always wins.
 * @param confirm - the runtime's `ConfirmationProvider`, or null outside one.
 * @returns a function resolving true to drop the edits, or undefined when nothing can ask.
 * @example
 * const ask = useLeaveQuestion(props.confirmLeave, use(ConfirmationContext));
 */
export function useLeaveQuestion(
  confirmLeave: (() => boolean | Promise<boolean>) | undefined,
  confirm: ConfirmFunction | null | undefined,
): (() => boolean | Promise<boolean>) | undefined {
  const t = useUiText();
  if (confirmLeave !== undefined) return confirmLeave;
  if (confirm === null || confirm === undefined) return undefined;
  return () =>
    confirm({
      title: t(K.discard_title),
      description: t(K.discard_description),
      confirmLabel: t(K.discard),
      cancelLabel: t(K.keep_editing),
      tone: "danger",
    });
}
