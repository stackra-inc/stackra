/**
 * Stackra file contract:
 * Purpose: what every web StatusBar item draws inside its box: a dot, then an icon (the caller's, or with neither the
 *          tone's own shape) at 14 px in the tone's colour, the tone's words for assistive technology ("Warning:"),
 *          then the item's words, which truncate with an ellipsis and take their direction from their first letter.
 *          `warning` and `danger` colour the words as well, `danger` in medium weight.
 * Boundary: internal, not in the `react` barrel: `StatusBar.Item` and `StatusBar.Button` import it by path. The dot and
 *           the icon are hidden from assistive technology, because the words say the state. Colours are theme roles in
 *           inline styles (the feedback family's `--feedback-<tone>` marks and `-text` words, the StatusBadge dot's
 *           roles), so dark mode and a product's theme follow and a test can read them.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); STA-3748 (the feedback family); STA-3811 (G4); WCAG 2.2 SC 1.4.1 and
 *          1.4.11.
 */
import { cn } from "@heroui/react";
import type { ReactElement, ReactNode } from "react";

import type { FeedbackTone } from "#contracts/enums/feedback-tone.enum";
import type { StatusBarItemContractProps } from "#contracts/types/status-bar-item-contract-props.type";
import { STATUS_DOT_ROLE } from "#core/constants/status-dot-role.constant";
import { statusBarTonePrefix } from "#core/functions/status-bar-tone-prefix.function";
import { FeedbackIcon } from "#react/feedback-icon/feedback-icon";
import { useUiText } from "#react/hooks/use-ui-text";
import { SlotIcon } from "#react/slot-icon/slot-icon";
import { VisuallyHidden } from "#react/visually-hidden/visually-hidden";

/** What the inside of an item takes: an item's look, and its words, which an icon-only button leaves out. */
type StatusBarContentProps = Pick<StatusBarItemContractProps, "icon" | "tone" | "hasDot"> & {
  readonly children?: ReactNode;
};

/** The colour of a tone's icon: the feedback family's mark for a state, the accent's own for `accent`. */
const markColourOf = (tone: Exclude<FeedbackTone, "default">): string =>
  tone === "accent" ? "var(--accent)" : `var(--feedback-${tone})`;

/** The inside of a StatusBar item: its dot or icon, its tone in words, and its words. */
export function StatusBarContent({
  icon,
  tone = "default",
  hasDot = false,
  children,
}: StatusBarContentProps): ReactElement {
  const prefix = statusBarTonePrefix(useUiText(), tone);
  // With no icon and no dot, a state draws its own shape, so it never rests on colour alone.
  const mark =
    icon ?? (hasDot || tone === "default" ? undefined : <FeedbackIcon tone={tone} isDecorative />);
  return (
    <span
      data-slot="status-bar-content"
      className={cn("flex min-w-0 items-center gap-1", tone === "danger" && "font-medium")}
      {...(tone === "warning" || tone === "danger"
        ? { style: { color: `var(--feedback-${tone}-text)` } }
        : {})}
    >
      {hasDot ? (
        <span
          aria-hidden
          data-slot="status-bar-dot"
          className="size-2 shrink-0 rounded-[var(--radius-pill)]"
          style={{ backgroundColor: `var(--${STATUS_DOT_ROLE[tone]})` }}
        />
      ) : null}
      {mark === undefined ? null : (
        <span
          aria-hidden
          data-slot="status-bar-icon"
          className="inline-flex shrink-0 [&_svg]:size-3.5"
          {...(tone === "default" ? {} : { style: { color: markColourOf(tone) } })}
        >
          <SlotIcon icon={mark} />
        </span>
      )}
      {/* The space keeps the tone's word apart from the item's own in the spoken name. */}
      {prefix === undefined ? null : <VisuallyHidden>{`${prefix} `}</VisuallyHidden>}
      {/* `dir="auto"`: words that start left to right ("Ln 4, Col 2") keep their order in a right-to-left bar. */}
      {children == null ? null : (
        <span data-slot="status-bar-words" dir="auto" className="min-w-0 truncate">
          {children}
        </span>
      )}
    </span>
  );
}
