/**
 * Stackra file contract:
 * Purpose: the native `StatusBadge`: a record's state as a neutral `Chip` with a 6 pt dot in the state's tone before
 *          the text, the adapted form HeroUI Native documents (it ships no status component), or, with
 *          `indicator="icon"`, the tone's icon in that colour in the dot's place (STA-3748), so the state never rests on
 *          colour alone. The feedback family's `ai` and `loading` take the theme's `feedback-ai` and `feedback-loading`
 *          marks (the AI icon and the spinner as icons).
 * Boundary: builds on `#native/chip/chip`; the text carries the meaning, the dot or icon repeats it and stays hidden
 *           from screen readers; never a live region. A dot of the five shared tones is a `View` coloured with
 *           `useThemeColor`, with no class; a dot of `ai` or `loading` takes the Uniwind colour class of the theme's
 *           family mark (`bg-feedback-ai`), written in full so Uniwind finds it.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0304 (decisions 3 and 4); WCAG 2.2 SC 1.4.1; STA-3748.
 */
import type { ReactElement } from "react";
import { useThemeColor } from "heroui-native";
import { View } from "react-native";

import type { FeedbackTone } from "#contracts/enums/feedback-tone.enum";
import { FEEDBACK_BY_TONE } from "#core/constants/feedback-by-tone.constant";
import { STATUS_DOT_ROLE } from "#core/constants/status-dot-role.constant";
import { heroToneOf } from "#core/functions/hero-tone-of.function";
import { Chip } from "#native/chip/chip";
import { FeedbackIcon } from "#native/feedback-icon/feedback-icon";
import { Icon } from "#native/icon/icon";
import type { StatusBadgeProps } from "#native/status-badge/status-badge.props";

/** The dot's shape: a 6 pt circle, matching the web badge's 6 px. */
const DOT_SIZE = 6;

/** The dot of a tone with no HeroUI colour: the theme's family mark as a Uniwind class. */
const FAMILY_DOT: Readonly<Partial<Record<FeedbackTone, string>>> = Object.freeze({
  ai: "bg-feedback-ai",
  loading: "bg-feedback-loading",
});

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
  const hero = heroToneOf(tone);
  const backgroundColor = useThemeColor(STATUS_DOT_ROLE[hero]);
  const familyDot = FAMILY_DOT[tone];
  const startIcon =
    indicator === "icon" ? (
      familyDot === undefined ? (
        <Icon name={FEEDBACK_BY_TONE[hero].icon} size="sm" tone={STATUS_DOT_ROLE[hero]} />
      ) : (
        <FeedbackIcon tone={tone} isDecorative />
      )
    ) : (
      <View
        {...(familyDot === undefined ? {} : { className: familyDot })}
        style={{
          width: DOT_SIZE,
          height: DOT_SIZE,
          borderRadius: DOT_SIZE / 2,
          ...(familyDot === undefined ? { backgroundColor } : {}),
        }}
      />
    );
  return (
    <Chip {...rest} startIcon={startIcon}>
      {children}
    </Chip>
  );
}
