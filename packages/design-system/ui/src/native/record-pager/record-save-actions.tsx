/**
 * Stackra file contract:
 * Purpose: the native `RecordSaveActions`: the footer actions of an edit drawer opened from a list. While the list's
 *          current view has a next record, "Save and next" is the primary action (it saves, then shows the record that
 *          was next) and Save stays beside it; otherwise Save alone is the primary.
 * Boundary: saving is the caller's `onSave` and moving its `onMove`; a save that answers `false` stays on the record.
 *           Both buttons refuse presses while either save runs.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); STA-3747 (plan S4, owner approval 2026-12-08).
 */
import { useState, type ReactElement } from "react";
import { View } from "react-native";

import { RECORD_PAGER_KEYS } from "#core/constants/record-pager-keys.constant";
import { useRecordPager } from "#react/hooks/use-record-pager";
import { useUiText } from "#react/hooks/use-ui-text";
import { Button } from "#native/button/button";
import type { RecordSaveActionsProps } from "#native/record-pager/record-save-actions.props";

/** The record pager's keys. */
const K = RECORD_PAGER_KEYS.ui.record_pager;

/** Save, and "Save and next" while the list has a next record. */
export function RecordSaveActions({
  list,
  recordId,
  onMove,
  onSave,
  isSaving = false,
  isDisabled = false,
  saveLabel,
  saveAndNextLabel,
  className,
}: RecordSaveActionsProps): ReactElement {
  const t = useUiText();
  const pager = useRecordPager({ list, recordId, onMove });
  const [pending, setPending] = useState<"save" | "next" | null>(null);
  const hasNext = pager?.nextId !== undefined;
  const run = async (which: "save" | "next") => {
    setPending(which);
    try {
      if (which === "next" && pager !== null) await pager.saveAndNext(onSave);
      else await onSave();
    } finally {
      setPending(null);
    }
  };
  // The button that is not saving refuses presses too, so one save never starts over another.
  const refuses = (which: "save" | "next") =>
    isDisabled || isSaving || (pending !== null && pending !== which);
  return (
    <View className={`flex-row flex-wrap items-center justify-end gap-2 ${className ?? ""}`}>
      <Button
        variant={hasNext ? "secondary" : "primary"}
        isDisabled={refuses("save")}
        isLoading={pending === "save"}
        onPress={() => void run("save")}
      >
        {saveLabel ?? t(K.save)}
      </Button>
      {hasNext ? (
        <Button
          variant="primary"
          isDisabled={refuses("next")}
          isLoading={pending === "next"}
          onPress={() => void run("next")}
        >
          {saveAndNextLabel ?? t(K.save_and_next)}
        </Button>
      ) : null}
    </View>
  );
}
