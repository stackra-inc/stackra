/**
 * Stackra file contract:
 * Purpose: the web `InlineConfirm`: a short question asked inside the overlay that owns the work. It covers the
 *          overlay's content with a dimmed layer and shows a small `alertdialog` panel (the question as its heading,
 *          an optional line that describes it, a cancel and a confirm button). Focus starts on cancel and Tab stays
 *          on the two buttons; Escape or cancel put the person back where they were, and focus returns to what had it.
 * Boundary: render it as the last child of the overlay (a Drawer, a Sheet, a Modal's body), which it covers through
 *           `absolute inset-0`; the overlay's panel is the positioned box. Escape on the question is the question's
 *           and never reaches the overlay, so one Escape closes one layer. While the confirmed work runs
 *           (`isLoading`, or a promise `onConfirm` returned) the confirm button is busy and nothing cancels; the app
 *           closes the question (`isOpen`). Tokens only, logical sides, light and dark from the theme.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); STA-3049 (a confirm inside the drawer, owner approval 2026-12-08);
 *          WAI-ARIA `alertdialog`; WCAG 2.2 SC 2.1.2, 2.4.3 and 3.3.4.
 */
import { cn } from "@heroui/react";
import { useId, useRef, useState, type KeyboardEvent, type ReactElement } from "react";

import { CONFIRM_KEYS } from "#core/constants/confirm-keys.constant";
import { isThenable } from "#core/functions/is-thenable.function";
import { Button } from "#react/button/button";
import { Heading } from "#react/heading/heading";
import { useUiText } from "#react/hooks/use-ui-text";
import type { InlineConfirmProps } from "#react/inline-confirm/inline-confirm.props";

/** Asks inside the overlay that owns the question; draws nothing while closed. */
export function InlineConfirm({ isOpen, ...rest }: InlineConfirmProps): ReactElement | null {
  // Mounted only while open, so the focus it takes and gives back belongs to one asking.
  return isOpen ? <InlineConfirmPanel {...rest} /> : null;
}

/** The question while it shows. */
function InlineConfirmPanel({
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = "danger",
  isLoading = false,
  onConfirm,
  onCancel,
  className,
}: Omit<InlineConfirmProps, "isOpen">): ReactElement {
  const t = useUiText();
  const titleId = useId();
  const descriptionId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [isRunning, setRunning] = useState(false);
  // What had focus before the question took it, read once before the cancel button takes focus.
  const [before] = useState(() =>
    typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null),
  );
  const isBusy = isLoading || isRunning;

  const giveFocusBack = () => {
    if (before?.isConnected) before.focus();
  };
  const cancel = () => {
    if (isBusy) return;
    onCancel?.();
    giveFocusBack();
  };
  const confirm = () => {
    const result = onConfirm?.();
    if (!isThenable(result)) return;
    setRunning(true);
    const settle = () => setRunning(false);
    result.then(settle, settle);
  };

  // Escape closes this question only, and Tab cycles between its two buttons.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancel();
      return;
    }
    if (event.key !== "Tab") return;
    const buttons = [...(panel.current?.querySelectorAll<HTMLElement>("button") ?? [])];
    const first = buttons[0];
    const last = buttons.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  return (
    <div
      data-slot="inline-confirm"
      className="absolute inset-0 z-(--z-raised) flex items-end justify-center bg-background/75 p-4 sm:items-center"
    >
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- reason: an alertdialog handles Escape and keeps Tab inside itself (WAI-ARIA dialog pattern) */}
      <div
        ref={panel}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        {...(description == null ? {} : { "aria-describedby": descriptionId })}
        onKeyDown={onKeyDown}
        className={cn(
          "flex w-full max-w-sm flex-col gap-3 rounded-[var(--radius-container)] border border-separator bg-overlay p-4 text-overlay-foreground shadow-overlay",
          className,
        )}
      >
        <Heading level={2} type="h5" id={titleId}>
          {title}
        </Heading>
        {description == null ? null : (
          <div id={descriptionId} className="text-sm text-muted">
            {description}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="secondary"
            // oxlint-disable-next-line jsx-a11y/no-autofocus -- reason: a question focuses its least destructive answer (WAI-ARIA alertdialog)
            autoFocus
            isDisabled={isBusy}
            onPress={cancel}
          >
            {cancelLabel ?? t(CONFIRM_KEYS.ui.confirm.cancel)}
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            isLoading={isBusy}
            onPress={confirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
