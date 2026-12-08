/**
 * Stackra file contract:
 * Purpose: the native `Chip` on HeroUI Native's Chip: maps the shared contract (`tone` to `color`, the web defaults
 *          passed explicitly, text into `Chip.Label`, icons sized and coloured through `LucideProvider` to the label)
 *          and passes every other HeroUI Native prop through, press handlers excepted. The feedback family's `ai` and
 *          `loading` (STA-3748) draw HeroUI Native's neutral `default` chip with their own icon (`sparkles`,
 *          `hourglass`) before the text, unless `startIcon` names another.
 * Boundary: no styling of its own; `labelColor` mirrors HeroUI Native's label rules. A display element: HeroUI
 *          Native's root is a `Pressable`, and with no handler it reads to a screen reader as one element named by
 *          its text. Interaction is a TagGroup or a Button, never a chip.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0165 (HeroUI Native on native); ADR 0304 (decision 3); owner
 *          decision 6 of STA-350 (thin wrappers).
 */
import type { ReactElement } from "react";
import type { Tone } from "@stackra/contracts";
import { Chip as HeroChip, useThemeColor, type ThemeColor } from "heroui-native";
import { LucideProvider } from "lucide-react-native";

import type { ChipVariant } from "#contracts/enums/chip-variant.enum";
import type { Size } from "#contracts/enums/size.enum";
import { FEEDBACK_BY_TONE } from "#core/constants/feedback-by-tone.constant";
import { heroToneOf } from "#core/functions/hero-tone-of.function";
import { SlotIcon } from "#native/slot-icon/slot-icon";
import type { ChipProps } from "#native/chip/chip.props";

/** The size of an icon beside the label of each chip size: the label's own text size in points. */
const CHIP_ICON_SIZE: Readonly<Record<Size, number>> = Object.freeze({ sm: 12, md: 14, lg: 16 });

/**
 * The theme colour of a chip's text, which its icons take too: solid on `primary`, the soft foreground otherwise.
 * Taken from HeroUI Native's chip stylesheet.
 */
function labelColor(variant: ChipVariant, tone: Tone): ThemeColor {
  return variant === "primary" ? `${tone}-foreground` : `${tone}-soft-foreground`;
}

/**
 * A compact, non-interactive label. HeroUI Native defaults to a filled accent chip; the wrapper passes the web's
 * defaults (`secondary`, `default`, `md`) so one chip reads the same on both runtimes. A string or number child
 * becomes the label, which HeroUI Native would otherwise leave bare beside an icon.
 */
export function Chip({
  variant = "secondary",
  tone = "default",
  size = "md",
  startIcon,
  endIcon,
  children,
  ...rest
}: ChipProps): ReactElement {
  const hero = heroToneOf(tone);
  const color = useThemeColor(labelColor(variant, hero));
  const isText = typeof children === "string" || typeof children === "number";
  // `ai` and `loading` have no colour of their own: a neutral chip, and their icon says which they are.
  const ownIcon = tone === "ai" || tone === "loading" ? FEEDBACK_BY_TONE[tone].icon : undefined;
  return (
    <HeroChip {...rest} variant={variant} color={hero} size={size}>
      {/* Both fields: a nested Lucide provider replaces every one the app's provider set. */}
      <LucideProvider size={CHIP_ICON_SIZE[size]} color={color}>
        <SlotIcon icon={startIcon ?? ownIcon} />
        {isText ? <HeroChip.Label>{children}</HeroChip.Label> : children}
        <SlotIcon icon={endIcon} />
      </LucideProvider>
    </HeroChip>
  );
}
