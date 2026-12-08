/**
 * Stackra file contract:
 * Purpose: the web `StatusBadge`: a record's state as a neutral `Chip` with a 6 px dot in the state's tone before the
 *          text, the adapted form HeroUI documents (it ships no status component), or, with `indicator="icon"`, the
 *          tone's icon in that colour in the dot's place (STA-3748), so the state never rests on colour alone. The
 *          feedback family's `ai` and `loading` take the theme's `--feedback-ai` and `--feedback-loading` marks.
 * Boundary: builds on `#react/chip/chip`; the text carries the meaning, the dot or icon repeats it and stays hidden from
 *           assistive technology; never a live region. The dot is an inline style, so it needs no `@source` line and a
 *           test can read it.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0304 (decisions 3 and 4); WCAG 2.2 SC 1.4.1; STA-3748.
 */
import type { CSSProperties, ReactElement } from "react";

import { STATUS_DOT_ROLE } from "#core/constants/status-dot-role.constant";
import { Chip } from "#react/chip/chip";
import { FeedbackIcon } from "#react/feedback-icon/feedback-icon";
import type { StatusBadgeProps } from "#react/status-badge/status-badge.props";

/** The dot's shape: a 6 px circle HeroUI's own status sample uses, which never shrinks in a tight row. */
const DOT_STYLE: CSSProperties = {
  width: 6,
  height: 6,
  borderRadius: "var(--radius-pill)",
  flexShrink: 0,
};

/**
 * A record's state: its name as text, with a dot (or the tone's icon) in the state's tone before it. The chip stays
 * neutral so the text keeps its contrast; the dot or icon only repeats the meaning.
 */
export function StatusBadge({
  tone = "default",
  indicator = "dot",
  children,
  ...rest
}: StatusBadgeProps): ReactElement {
  const color = `var(--${STATUS_DOT_ROLE[tone]})`;
  return (
    <Chip
      {...rest}
      startIcon={
        indicator === "icon" ? (
          <span data-slot="status-badge-icon" className="inline-flex shrink-0" style={{ color }}>
            <FeedbackIcon tone={tone} isDecorative />
          </span>
        ) : (
          <span data-slot="status-badge-dot" style={{ ...DOT_STYLE, backgroundColor: color }} />
        )
      }
    >
      {children}
    </Chip>
  );
}
