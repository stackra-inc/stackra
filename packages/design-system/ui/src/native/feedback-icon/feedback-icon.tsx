/**
 * Stackra file contract:
 * Purpose: draws the icon of a message on native: the one the caller gave, or the tone's own from `FEEDBACK_BY_TONE`
 *          (info, circle-check, triangle-alert, circle-alert), at 16 pt in the tone's theme colour, so an Alert's and a
 *          Toast's indicator colours itself by tone. The feedback family's two tones with no colour of their own
 *          (STA-3748) are drawn with a mark of their own: `ai` the AI icon (`sparkles`) in the theme's `feedback-ai`
 *          Uniwind colour, `loading` the spinner; each carries the tone's word ("AI", "Loading") as its accessible name
 *          unless `isDecorative`, so the status is never colour alone.
 * Boundary: internal, not in the `native` barrel; Alert and Toast import it by path. The tone colour is set here
 *           because a native icon does not inherit the colour of its holder. The tone icons come from `Icon`'s own
 *           registry (`UI_ICONS`), so a message shows its icon with nothing registered and an app's own icon of the
 *           same name still wins, here as in AlertDialog. A theme without the family's marks draws the AI icon in the
 *           holder's colour.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 10); ADR 0312 (decision 3); WCAG 2.2 SC 1.4.1 and
 *          1.1.1; STA-3748.
 */
import { LucideProvider } from "lucide-react-native";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";

import { FEEDBACK_BY_TONE } from "#core/constants/feedback-by-tone.constant";
import { FEEDBACK_KEYS } from "#core/constants/feedback-keys.constant";
import { ICON_SIZES } from "#core/constants/icon-sizes.constant";
import { heroToneOf } from "#core/functions/hero-tone-of.function";
import { useUiText } from "#react/hooks/use-ui-text";
import { Icon } from "#native/icon/icon";
import { Spinner } from "#native/spinner/spinner";
import type { FeedbackIconProps } from "#native/feedback-icon/feedback-icon.props";

/**
 * Draws a message's icon: an element as given, a name or the tone's default through `Icon` at 16 pt in the tone's
 * colour, and for `loading` the spinner.
 */
export function FeedbackIcon({ tone, icon, isDecorative = false }: FeedbackIconProps): ReactNode {
  const t = useUiText();
  // Read on every render, so the hook order is stable; used only for the `ai` mark.
  const [aiColour] = useCSSVariable(["--color-feedback-ai"]);
  if (icon !== undefined && typeof icon !== "string") return icon;
  const isOwnMark = icon === undefined && (tone === "ai" || tone === "loading");
  // The two tones with no colour of their own say what they are in words, unless text beside them already does.
  const word = isOwnMark && !isDecorative ? t(FEEDBACK_KEYS.ui.feedback[tone]) : undefined;
  if (isOwnMark && tone === "loading")
    return (
      <View
        {...(word
          ? { accessible: true, accessibilityRole: "image" as const, accessibilityLabel: word }
          : {})}
      >
        <Spinner size="sm" tone="muted" />
      </View>
    );
  if (isOwnMark)
    return (
      // An icon with no tone takes its holder's colour: the theme's AI mark.
      <LucideProvider
        size={ICON_SIZES.sm}
        {...(typeof aiColour === "string" && aiColour !== "" ? { color: aiColour } : {})}
      >
        <Icon name={FEEDBACK_BY_TONE.ai.icon} {...(word ? { label: word } : {})} />
      </LucideProvider>
    );
  return <Icon name={icon ?? FEEDBACK_BY_TONE[tone].icon} size="sm" tone={heroToneOf(tone)} />;
}
