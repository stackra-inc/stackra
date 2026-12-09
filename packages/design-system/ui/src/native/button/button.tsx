/**
 * Stackra file contract:
 * Purpose: the native `Button` on HeroUI Native: maps the shared contract (`isLoading` to a blocked press, the `busy`
 *          state and a spinner in the label colour; `isFullWidth` to `w-full`; `label` to `accessibilityLabel`; a
 *          string label into `Button.Label`) and passes every other HeroUI Native prop through unchanged, the press
 *          feedback (`feedbackVariant`, `animation`, `background`) included. With `isMainAction` it is its view's main
 *          action: the flat core button, busy while `isLoading` is on or the promise `onPress` returned runs (the shared
 *          `useMainAction`); a phone shows no keycap and no route, which are the web's.
 * Boundary: no styling of its own beyond `w-full` and the glass of the quiet variants (`useGlassButton`: secondary,
 *          tertiary and outline on Liquid Glass on iOS 26 and later, solid elsewhere, while disabled and under
 *          reduced transparency or more contrast). HeroUI
 *          Native neither sizes nor colours a button's icons, so the content sits in a `LucideProvider` that gives
 *          every Lucide icon the label's size and colour. An icon-only button is built through `IconButton`, so
 *          `isIconOnly` is not a prop here.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 7); ADR 0165 (HeroUI Native on native); owner
 *          decision 6 of STA-350; ADR 0319 (the glass quiet variants).
 */
import type { ReactElement } from "react";
import { Button as HeroButton, Spinner, cn, useThemeColor, type ThemeColor } from "heroui-native";
import { LucideProvider } from "lucide-react-native";

import type { ButtonVariant } from "#contracts/enums/button-variant.enum";
import type { MainActionContractProps } from "#contracts/types/main-action-contract-props.type";
import { ICON_SIZES } from "#core/constants/icon-sizes.constant";
import { omitUndefined } from "#core/functions/omit-undefined.function";
import { useMainAction } from "#react/hooks/use-main-action";
import { useGlassButton } from "#native/glass/use-glass-button";
import { withHaptic } from "#native/haptics/with-haptic.function";
import { SlotIcon } from "#native/slot-icon/slot-icon";
import type { ButtonProps } from "#native/button/button.props";

/**
 * The theme colour of the label of each variant, from HeroUI Native's button stylesheet. It colours the spinner and
 * the icons; typed over every variant so a new one fails to compile until it has a colour.
 */
const LABEL_COLOR: Readonly<Record<ButtonVariant, ThemeColor>> = Object.freeze({
  primary: "accent-foreground",
  secondary: "accent-soft-foreground",
  tertiary: "default-foreground",
  outline: "default-foreground",
  ghost: "default-foreground",
  danger: "danger-foreground",
  "danger-soft": "danger-soft-foreground",
  glass: "default-foreground",
  // The core fill takes the accent's label colour: paper on light and ink on dark, as the core-foreground does.
  core: "accent-foreground",
});

/**
 * A button on HeroUI Native. While `isLoading` the press is refused without the disabled dimming, the state reports
 * `busy`, and a spinner replaces the start icon. A string or number child becomes the label; HeroUI would crash on a
 * bare string beside an icon.
 */
export function Button({
  variant = "primary",
  shape = "default",
  size = "md",
  isDisabled = false,
  isLoading = false,
  isFullWidth = false,
  startIcon,
  endIcon,
  label,
  onPress: pressed,
  children: given,
  className,
  accessibilityState,
  // Shortcut props are accepted and draw nothing on native yet: hardware-keyboard hints are a later step (ADR 0508).
  shortcut: _shortcut,
  shortcutId: _shortcutId,
  action,
  isMainAction,
  ...rest
}: ButtonProps & MainActionContractProps): ReactElement {
  // A main action is the flat core button; beside `isMainAction` the types refuse any other variant.
  const look = isMainAction === true ? "core" : variant;
  const main = useMainAction({
    isMainAction: isMainAction === true,
    isLoading,
    run: pressed ?? action?.run,
  });
  const children = given ?? action?.label;
  const labelColor = useThemeColor(LABEL_COLOR[look]);
  const glass = useGlassButton(look, isDisabled);
  const isBlocked = isDisabled || main.isRunning;
  // `disabled` is not on HeroUI Native's props (it owns the pressable's flag through `isDisabled`), but its pressable
  // reads it after its own, so a spread is how a loading button stops pressing without the dimming `isDisabled`
  // adds. TypeScript checks no excess property on a JSX spread.
  const blocksPress = { disabled: isBlocked } as const;
  const content =
    typeof children === "string" || typeof children === "number" ? (
      <HeroButton.Label>{children}</HeroButton.Label>
    ) : (
      children
    );

  return (
    <HeroButton
      // Before the rest, so a caller's own `background` (or `null`) wins.
      {...(glass ? { background: glass.background } : {})}
      {...rest}
      // A glass button is HeroUI Native's tertiary on Liquid Glass (`useGlassButton`), and tertiary where it is solid.
      variant={look === "glass" ? "tertiary" : look === "core" ? "primary" : look}
      size={size}
      isDisabled={isDisabled}
      {...blocksPress}
      {...omitUndefined({
        onPress: withHaptic("impact", main.press),
        className:
          cn(
            isFullWidth && "w-full",
            glass?.className,
            look === "core" && "bg-core-strong",
            shape === "pill" && "rounded-[var(--radius-pill)]",
            className,
          ) || undefined,
      })}
      {...(label ? { accessibilityLabel: label } : {})}
      // Replaces HeroUI's own state whole, so the disabled flag is written again beside `busy`.
      accessibilityState={{ ...accessibilityState, disabled: isBlocked, busy: main.isRunning }}
    >
      <LucideProvider size={ICON_SIZES[size === "sm" ? "sm" : "md"]} color={labelColor}>
        {main.isRunning ? <Spinner size="sm" color={labelColor} /> : <SlotIcon icon={startIcon} />}
        {content}
        <SlotIcon icon={endIcon} />
      </LucideProvider>
    </HeroButton>
  );
}
