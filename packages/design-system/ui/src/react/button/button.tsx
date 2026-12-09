/**
 * Stackra file contract:
 * Purpose: the web `Button` on HeroUI v3: maps the shared contract onto HeroUI's button (`isLoading` to `isPending`
 *          with a hidden current-colour spinner in the start slot, `isFullWidth` to `fullWidth`, `label` to
 *          `aria-label`) and passes every other HeroUI prop through unchanged. With `href` (and not disabled or
 *          loading) it is React Aria's `Link` with the same HeroUI classes, the composition `PageActions` uses, so it
 *          navigates through the nearest `RouterProvider`; `target` reaches the `<a>`. With `isMainAction` it is its
 *          view's main action in the core variant: its key in an inset keycap (`MainActionKeycap`), and while the work
 *          runs, the route (`MainActionRoute`) in place of the spinner, ending in a check that `MainActionStatus` says.
 * Boundary: `shortcut` or `action` register the key with the nearest ShortcutProvider and draw the hint (ADR 0508);
 *          an `aria-keyshortcuts` the caller passes (a key the app binds itself, drawn with a `ShortcutHint` child)
 *          reaches the element, which React Aria's button would otherwise drop (STA-3480);
 *          no styling of its own; the look is HeroUI's, themed by `@stackra/tokens`. An icon-only button is built
 *          through `IconButton`, whose type requires the accessible name, so `isIconOnly` is not a prop here. The
 *          running and done state of the main action is the shared `useMainAction`'s.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 7); ADR 0165 (UI contract, HeroUI v3 on web); owner
 *          decision 6 of STA-350 (thin wrappers); ADR 0520 (one main action).
 */
import type { ReactElement } from "react";
import { Button as HeroButton, Spinner, cn } from "@heroui/react";
import { Link as RouterLink } from "react-aria-components";

import type { MainActionContractProps } from "#contracts/types/main-action-contract-props.type";
import { omitUndefined } from "#core/functions/omit-undefined.function";
import { plainTextOf } from "#react/hooks/plain-text-of.function";
import { useActionShortcut } from "#react/hooks/use-action-shortcut";
import { useMainAction } from "#react/hooks/use-main-action";
import { Icon } from "#react/icon/icon";
import { SlotIcon } from "#react/slot-icon/slot-icon";
import type { ButtonProps } from "#react/button/button.props";
import { glassButtonClasses } from "#react/button/glass-button-classes.function";
import { heroButtonVariant } from "#react/button/hero-button-variant.function";
import { MainActionKeycap } from "#react/button/main-action-keycap";
import { MainActionRoute } from "#react/button/main-action-route";
import { MainActionStatus } from "#react/button/main-action-status";

/**
 * A button on HeroUI v3. While `isLoading` the press is refused and focus stays on the button; the spinner replaces
 * the start icon and is hidden from assistive technology, so the accessible name stays the label and the pending
 * state is exposed only as `aria-disabled`. A main action (`isMainAction`) runs its route instead of the spinner.
 */
// shortcut: no spoken "loading" state (WCAG 4.1.3), owner decision O12 keeps the name unchanged; a `loadingLabel`
// prop arrives with @stackra/i18n, when the announcement can be translated.
export function Button({
  variant,
  shape,
  className,
  size,
  isDisabled,
  onPress,
  isLoading,
  isFullWidth,
  startIcon,
  endIcon,
  label,
  children,
  shortcut,
  shortcutId,
  action,
  href,
  target,
  isMainAction,
  "aria-keyshortcuts": ariaKeyShortcuts,
  ...rest
}: ButtonProps & MainActionContractProps): ReactElement {
  const isMain = isMainAction === true;
  // The main action is the core; beside `isMainAction` the types refuse any other variant.
  const look = isMain ? "core" : variant;
  const text = children ?? action?.label;
  const main = useMainAction({
    isMainAction: isMain,
    isLoading: isLoading ?? false,
    run: onPress ?? action?.run,
  });
  const keys = useActionShortcut({
    shortcut,
    shortcutId,
    // The main action's key runs the same press as the button, which keeps the route running.
    action: isMain && action !== undefined ? { ...action, run: main.press ?? action.run } : action,
    label: label ?? plainTextOf(text),
    run: main.press,
    isDisabled: (isDisabled ?? false) || main.isRunning,
    canInline: (rest as { isIconOnly?: boolean }).isIconOnly !== true,
    ariaKeyShortcuts,
  });
  // The start slot: the main action's check once its work is done, the spinner while any other button loads.
  const start = main.isDone ? (
    <Icon name="check" />
  ) : isLoading === true && !isMain ? (
    <Spinner color="current" size="sm" aria-hidden="true" />
  ) : (
    <SlotIcon icon={startIcon ?? action?.icon} />
  );
  const content = (
    <>
      {start}
      {text}
      <SlotIcon icon={endIcon} />
      {isMain ? <MainActionKeycap keys={keys.inlineKeys} /> : keys.hint}
      {keys.badge}
      {isMain ? <MainActionRoute isRunning={main.isRunning} isDone={main.isDone} /> : null}
    </>
  );
  // The main action says "Done" beside itself, so the words never join its name.
  const wrap = (element: ReactElement): ReactElement =>
    isMain ? (
      <>
        {keys.wrap(element)}
        <MainActionStatus isDone={main.isDone} />
      </>
    ) : (
      keys.wrap(element)
    );
  // shortcut: a link takes the contract props, `href`, `target` and `className`, not HeroUI's button-only props (or
  // its ref), and its key shortcut runs `onPress`, not the navigation; upgrade when a caller needs either.
  if (href !== undefined && isDisabled !== true && !main.isRunning)
    return wrap(
      <RouterLink
        href={href}
        // The keys are written through the ref as well: React Aria's Link filters its DOM props (STA-3480).
        ref={keys.attach(undefined)}
        {...keys.aria}
        {...omitUndefined({
          target,
          onPress: main.press,
          className: cn(
            glassButtonClasses(look ?? "primary", size),
            shape === "pill" && "rounded-[var(--radius-pill)]",
            isFullWidth === true && "button--full-width",
            keys.badge !== null && "relative overflow-visible",
            isMain && "group/main-action",
            className,
          ),
        })}
        {...(label ? { "aria-label": label } : {})}
      >
        {content}
      </RouterLink>,
    );
  return wrap(
    <HeroButton
      {...rest}
      ref={keys.attach(rest.ref)}
      // A glass button is HeroUI's ghost drawn in the glass level by the material layer (`.button--glass`).
      {...omitUndefined({
        variant: look === undefined ? undefined : heroButtonVariant(look),
        size,
        isDisabled,
        onPress: main.press,
        className: cn(
          look === "glass" && "button--glass",
          // The core is HeroUI's primary filled by the theme's core-strong (`.button--core`, from `@stackra/tokens`).
          look === "core" && "button--core",
          shape === "pill" && "rounded-[var(--radius-pill)]",
          keys.badge !== null && "relative overflow-visible",
          // The main action keeps its full colour while its route runs, and is the group its keycap reads.
          isMain && "group/main-action data-[pending=true]:opacity-100",
          className,
        ),
      })}
      isPending={main.isRunning}
      fullWidth={isFullWidth ?? false}
      {...(label ? { "aria-label": label } : {})}
    >
      {content}
    </HeroButton>,
  );
}
