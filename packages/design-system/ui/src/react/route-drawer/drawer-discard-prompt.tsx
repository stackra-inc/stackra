/**
 * Stackra file contract:
 * Purpose: `DrawerDiscardPrompt`, the "discard unsaved changes?" question a drawer asks inside itself (never as a
 *          dialog of its own) before a close would drop edits: the drawer's content dims behind a small panel with
 *          Keep editing and Discard. Focus starts on Keep editing, the safe answer; Tab stays on the two buttons;
 *          Escape keeps editing; focus goes back where it was when the panel leaves.
 * Boundary: internal to `react/route-drawer`; mounted only while asking, so its focus and keys are its own then. The
 *           drawer makes its content inert behind it. The words are the package's own (`ui.json`).
 * Runtime: browser
 * Governing contract: ADR 0312 (confirming); STA-3051 (the confirm sits inside the drawer); WCAG 2.2 SC 2.4.3 and
 *          3.3.4.
 */
import { useEffect, useId, useRef, type KeyboardEvent, type ReactElement } from "react";

import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { Button } from "#react/button/button";
import { Heading } from "#react/heading/heading";
import { useUiText } from "#react/hooks/use-ui-text";
import { Text } from "#react/text/text";

/** The question's words. */
const K = UI_KEYS.ui.route_drawer;

/** Asks, inside the drawer, whether to drop its unsaved edits. */
export function DrawerDiscardPrompt({
  onKeep,
  onDiscard,
}: {
  /** Keeps the drawer open with its edits. */
  readonly onKeep: () => void;
  /** Drops the edits and closes the drawer. */
  readonly onDiscard: () => void;
}): ReactElement {
  const t = useUiText();
  const titleId = useId();
  const bodyId = useId();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.querySelector<HTMLElement>("button")?.focus();
    return () => {
      if (before?.isConnected) before.focus();
    };
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onKeep();
      return;
    }
    if (event.key !== "Tab") return;
    const buttons = [...(panel.current?.querySelectorAll<HTMLElement>("button") ?? [])];
    const first = buttons.at(0);
    const last = buttons.at(-1);
    if (first === undefined || last === undefined) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      role="presentation"
      className="absolute inset-0 z-(--z-sticky) flex items-end justify-center bg-background/70 p-4 sm:items-center"
      data-slot="route-drawer-discard"
      onKeyDown={onKeyDown}
    >
      <div
        ref={panel}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="grid w-full max-w-sm gap-3 rounded-[var(--radius-container)] border border-separator bg-overlay p-4 shadow-overlay"
      >
        <Heading level={3} id={titleId}>
          {t(K.discard_title)}
        </Heading>
        <Text id={bodyId} tone="muted">
          {t(K.discard_body)}
        </Text>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onPress={onKeep}>
            {t(K.discard_keep)}
          </Button>
          <Button variant="danger" onPress={onDiscard}>
            {t(K.discard_confirm)}
          </Button>
        </div>
      </div>
    </div>
  );
}
