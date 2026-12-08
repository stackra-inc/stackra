/**
 * Stackra file contract:
 * Purpose: the web `FoldNote`: the small status that says an aside was folded to make room, with a Keep open button. It
 *          shows for four seconds each time `isShown` turns true (once per fold), stays while the pointer rests on it or
 *          focus is in it, and goes when the aside comes back or Keep open is pressed.
 * Boundary: a polite live region (`role="status"`), always in the page and empty while hidden, so its words are heard
 *           once and never as an alert. The app places it beside what folded (its classes) and decides what Keep open
 *           does: pin the aside and open it (`useSidebar().setPinned` and `setCollapsed`, or the SidePanel's state).
 *           Web only: on a phone the asides are sheets and never fold to make room. Its sides are logical, so it
 *           follows right-to-left.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); WCAG 2.2 SC 2.2.1 (held on hover and focus), 2.5.8 and 4.1.3; STA-3811
 *          (the adaptive asides).
 */
import { cn } from "@heroui/react";
import { useEffect, useState, type ReactElement } from "react";

import { FOLD_NOTE_KEYS } from "#core/constants/fold-note-keys.constant";
import { FOLD_NOTE_MS } from "#core/constants/fold-note-ms.constant";
import { Button } from "#react/button/button";
import type { FoldNoteProps } from "#react/fold-note/fold-note.props";
import { useUiText } from "#react/hooks/use-ui-text";

/** The note's keys. */
const K = FOLD_NOTE_KEYS.ui.fold_note;

/** The note that an aside was folded to make room. */
export function FoldNote({ isShown, onKeepOpen, className, ...rest }: FoldNoteProps): ReactElement {
  const t = useUiText();
  const [isVisible, setVisible] = useState(isShown);
  const [wasShown, setWasShown] = useState(isShown);
  const [isHeld, setHeld] = useState(false);
  // Once per fold: the note appears as a fold to make room starts, and goes as the aside comes back.
  if (isShown !== wasShown) {
    setWasShown(isShown);
    setVisible(isShown);
    setHeld(false);
  }
  useEffect(() => {
    if (!isVisible || isHeld) return undefined;
    const timer = setTimeout(() => setVisible(false), FOLD_NOTE_MS);
    return () => clearTimeout(timer);
  }, [isVisible, isHeld]);

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- reason: the status only holds itself open while the pointer or focus is on it (WCAG 2.2 SC 2.2.1); Keep open is the control
    <div
      {...rest}
      role="status"
      data-slot="fold-note"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHeld(false);
      }}
      className={cn(
        isVisible
          ? "flex w-max items-center gap-2 rounded-[var(--radius-container)] border border-separator bg-overlay py-1 ps-3 pe-1 text-sm shadow-overlay"
          : "",
        className,
      )}
    >
      {isVisible ? (
        <>
          <span>{t(K.folded)}</span>
          <Button
            variant="ghost"
            size="sm"
            onPress={() => {
              setVisible(false);
              setHeld(false);
              onKeepOpen();
            }}
          >
            {t(K.keep_open)}
          </Button>
        </>
      ) : null}
    </div>
  );
}
