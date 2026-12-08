/**
 * Stackra file contract:
 * Purpose: draws the icon of a message on web: the one the caller gave, or the tone's own from `FEEDBACK_BY_TONE`
 *          (info, circle-check, triangle-alert, circle-alert), at 16 px, in the colour of its holder, so an Alert's and
 *          a Toast's indicator colour it by tone with no extra rule. The feedback family's two tones with no colour of
 *          their own (STA-3748) are drawn with a mark of their own: `ai` the AI icon (`sparkles`) in the theme's
 *          `--feedback-ai`, `loading` the spinner in `--feedback-loading`; each carries the tone's word ("AI",
 *          "Loading") as its accessible name unless `isDecorative`, so the status is never colour alone.
 * Boundary: internal, not in the `react` barrel; Alert and Toast import it by path. The tone icons come from `Icon`'s own
 *           registry (`UI_ICONS`), so a message shows its icon with nothing registered and an app's own icon of the
 *           same name still wins, here as in AlertDialog. A theme without the family's marks leaves the colour to the
 *           holder.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 10); ADR 0312 (decision 3); WCAG 2.2 SC 1.4.1 and
 *          1.1.1; STA-3748.
 */
import type { ReactNode } from "react";

import { FEEDBACK_BY_TONE } from "#core/constants/feedback-by-tone.constant";
import { FEEDBACK_KEYS } from "#core/constants/feedback-keys.constant";
import { useUiText } from "#react/hooks/use-ui-text";
import { Icon } from "#react/icon/icon";
import { Spinner } from "#react/spinner/spinner";
import type { FeedbackIconProps } from "#react/feedback-icon/feedback-icon.props";

/**
 * Draws a message's icon: an element as given, a name or the tone's default through `Icon` at 16 px, and for `loading`
 * the spinner.
 */
export function FeedbackIcon({ tone, icon, isDecorative = false }: FeedbackIconProps): ReactNode {
  const t = useUiText();
  if (icon !== undefined && typeof icon !== "string") return icon;
  const isOwnMark = icon === undefined && (tone === "ai" || tone === "loading");
  // The two tones with no colour of their own say what they are in words, unless text beside them already does.
  const word = isOwnMark && !isDecorative ? t(FEEDBACK_KEYS.ui.feedback[tone]) : undefined;
  if (isOwnMark && tone === "loading")
    return (
      <span
        data-slot="feedback-icon"
        className="inline-flex"
        {...(word ? { role: "img", "aria-label": word } : {})}
      >
        <Spinner size="sm" tone="muted" style={{ color: "var(--feedback-loading)" }} />
      </span>
    );
  return (
    <Icon
      name={icon ?? FEEDBACK_BY_TONE[tone].icon}
      size="sm"
      {...(word ? { label: word } : {})}
      {...(isOwnMark ? { style: { color: "var(--feedback-ai)" } } : {})}
    />
  );
}
