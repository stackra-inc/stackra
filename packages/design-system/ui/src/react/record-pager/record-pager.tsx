/**
 * Stackra file contract:
 * Purpose: the web `RecordPager`: "5 of 7" with previous and next buttons (up and down chevrons) for a record drawer's
 *          header, stepping through its list as the list is filtered and sorted right now. K and J do the same while
 *          it shows, and the buttons' tooltips name the keys. Put it in `Drawer.Header`, which places it at the row's
 *          end.
 * Boundary: draws nothing while the list's current view does not hold the record, or holds it alone. The keys are the
 *           standard `record.previous` (K) and `record.next` (J) bindings, registered with the nearest
 *           ShortcutProvider: a person may remap them, and they never fire while typing or with single-key shortcuts
 *           off; without a provider only the buttons work. Moving with unsaved edits asks first (`confirmLeave`, else
 *           the ConfirmationProvider). After a move, focus goes to the button pressed, or to the other one at an end
 *           of the list. The place is announced politely when it changes.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0508 (shortcuts); STA-3747 (plan S4, owner approval 2026-12-08);
 *          WCAG 2.2 SC 2.4.3 (focus order) and 4.1.3 (status messages).
 */
import { cn } from "@heroui/react";
import { STANDARD_SHORTCUTS } from "@stackra/shortcuts";
import { use, useEffect, useRef, type ReactElement } from "react";

import { RECORD_PAGER_KEYS } from "#core/constants/record-pager-keys.constant";
import { ConfirmationContext } from "#react/confirmation/confirmation-context";
import { useLeaveQuestion } from "#react/hooks/use-leave-question";
import { useNumberFormat } from "#react/hooks/use-number-format";
import { useRecordPager } from "#react/hooks/use-record-pager";
import { useUiText } from "#react/hooks/use-ui-text";
import { IconButton } from "#react/icon-button/icon-button";
import type { RecordPagerProps } from "#react/record-pager/record-pager.props";

/** The record pager's keys. */
const K = RECORD_PAGER_KEYS.ui.record_pager;

/**
 * The button to focus once the record has changed. Module state, not a ref: a drawer may draw its header again for the
 * new record, and the new pager must still know which way the person went.
 */
let focusAfterMove: "previous" | "next" | null = null;

/** Previous and next through a list's current view, for a record drawer's header. */
export function RecordPager({
  list,
  recordId,
  onMove,
  isDirty,
  confirmLeave,
  label,
  className,
}: RecordPagerProps): ReactElement | null {
  const t = useUiText();
  const format = useNumberFormat();
  const ask = useLeaveQuestion(confirmLeave, use(ConfirmationContext));
  const pager = useRecordPager({ list, recordId, onMove, isDirty, confirmLeave: ask });
  const group = useRef<HTMLDivElement>(null);
  const index = pager?.index;
  useEffect(() => {
    const direction = focusAfterMove;
    if (direction === null || index === undefined) return;
    focusAfterMove = null;
    const [previous, next] = [...(group.current?.querySelectorAll("button") ?? [])];
    const wanted = direction === "previous" ? previous : next;
    // An end of the list cannot hold focus (its button is disabled): the other button takes it.
    (wanted !== undefined && !wanted.disabled
      ? wanted
      : direction === "previous"
        ? next
        : previous
    )?.focus();
  }, [index]);
  if (pager === null || pager.total < 2) return null;
  const go = (direction: "previous" | "next") => {
    focusAfterMove = direction;
    void pager.move(direction).then((moved) => {
      if (!moved && focusAfterMove === direction) focusAfterMove = null;
    });
  };
  return (
    <div
      ref={group}
      role="group"
      aria-label={label ?? t(K.label)}
      data-slot="record-pager"
      className={cn("flex shrink-0 items-center gap-0.5", className)}
    >
      <span aria-live="polite" className="px-1 text-sm text-muted tabular-nums">
        {t(K.position, { index: format(pager.index), total: format(pager.total) })}
      </span>
      <IconButton
        icon="chevron-up"
        label={t(K.previous)}
        variant="ghost"
        size="sm"
        shortcut={STANDARD_SHORTCUTS["record.previous"]}
        shortcutId="record.previous"
        isDisabled={pager.previousId === undefined}
        onPress={() => go("previous")}
      />
      <IconButton
        icon="chevron-down"
        label={t(K.next)}
        variant="ghost"
        size="sm"
        shortcut={STANDARD_SHORTCUTS["record.next"]}
        shortcutId="record.next"
        isDisabled={pager.nextId === undefined}
        onPress={() => go("next")}
      />
    </div>
  );
}
