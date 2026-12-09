/**
 * Stackra file contract:
 * Purpose: the native `RecordPager`: "5 of 7" with previous and next buttons (up and down chevrons) for a record
 *          drawer's header, stepping through its list as the list is filtered and sorted right now. Put it in
 *          `Drawer.Header`, which places it at the row's end.
 * Boundary: draws nothing while the list's current view does not hold the record, or holds it alone. No keys: a phone
 *           has no J and K. Moving with unsaved edits asks first (`confirmLeave`, else the ConfirmationProvider). The
 *           new place is announced once after each move (`AccessibilityInfo`), not when the pager first shows.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); STA-3747 (plan S4, owner approval 2026-12-08); WCAG 2.2 SC 4.1.3.
 */
import { use, useEffect, useRef, type ReactElement } from "react";
import { AccessibilityInfo, View } from "react-native";

import { RECORD_PAGER_KEYS } from "#core/constants/record-pager-keys.constant";
import { useLeaveQuestion } from "#react/hooks/use-leave-question";
import { useRecordPager } from "#react/hooks/use-record-pager";
import { useUiText } from "#react/hooks/use-ui-text";
import { ConfirmationContext } from "#native/confirmation/confirmation-context";
import { useNumberFormat } from "#native/hooks/use-number-format";
import { IconButton } from "#native/icon-button/icon-button";
import type { RecordPagerProps } from "#native/record-pager/record-pager.props";
import { Text } from "#native/text/text";

/** The record pager's keys. */
const K = RECORD_PAGER_KEYS.ui.record_pager;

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
  const position =
    pager === null ? "" : t(K.position, { index: format(pager.index), total: format(pager.total) });
  // The place is said when it changes from one shown place to another (a move), never when the pager first shows. The
  // list's order usually arrives a render after the pager mounts, so the first place shown is not a move either.
  const shown = pager === null || pager.total < 2 ? "" : position;
  const said = useRef("");
  useEffect(() => {
    const before = said.current;
    said.current = shown;
    if (before !== "" && shown !== "" && shown !== before)
      AccessibilityInfo.announceForAccessibility(shown);
  }, [shown]);
  if (pager === null || pager.total < 2) return null;
  return (
    <View
      accessibilityRole="toolbar"
      accessibilityLabel={label ?? t(K.label)}
      className={`flex-row items-center gap-1 ${className ?? ""}`}
    >
      <Text type="small" tone="muted" style={{ fontVariant: ["tabular-nums"] }}>
        {position}
      </Text>
      <IconButton
        icon="chevron-up"
        label={t(K.previous)}
        variant="ghost"
        size="sm"
        isDisabled={pager.previousId === undefined}
        onPress={() => void pager.move("previous")}
      />
      <IconButton
        icon="chevron-down"
        label={t(K.next)}
        variant="ghost"
        size="sm"
        isDisabled={pager.nextId === undefined}
        onPress={() => void pager.move("next")}
      />
    </View>
  );
}
