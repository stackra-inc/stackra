/**
 * Stackra file contract:
 * Purpose: the web `NavigationRail.Item`: one place of the rail, a 40 px square link with its 20 px icon (a monogram
 *          when it has none), its count or flag on the icon's top-end corner, and its label as the spoken name and the
 *          tooltip, with its keys. The current place takes the accent's soft fill and a bar on the rail's start edge,
 *          and is announced with `aria-current="page"`, so it never rests on colour alone.
 * Boundary: a React Aria `Link` (an `href` reaches the app's router through `RouterProvider`, the house Link's seam) in
 *           the house Tooltip; the count is the house Badge, heard after the label. A `shortcut` is bound through the
 *           shortcut registry and presses the link, so it follows the router as a click would. Each enabled link
 *           carries `data-navigation-item` (AppShell's drawer closes on it), and the bar and the icon are marked
 *           `data-slot="navigation-rail-marker"` and `navigation-rail-icon` for a theme to select. The monogram's letters
 *           are CSS generated content, never DOM text, so the name holds only the label. Every side is logical, so the
 *           bar and the count follow right-to-left.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decisions 1 and 7); ADR 0317 (decision 3); ADR 0508; ADR 0060
 *          (right-to-left); WCAG 2.2 SC 1.4.1, 2.4.7, 2.5.3, 2.5.8 and 4.1.2; STA-3480; STA-3811.
 */
import { cn } from "@heroui/react";
import { useShortcutActions } from "@stackra/shortcuts/react";
import { useRef, type ReactElement } from "react";
import { Link as AriaLink } from "react-aria-components";

import { initialsOf } from "#core/functions/initials-of.function";
import { omitUndefined } from "#core/functions/omit-undefined.function";
import { Badge } from "#react/badge/badge";
import type { NavigationRailItemProps } from "#react/navigation-rail/navigation-rail-item.props";
import { SlotIcon } from "#react/slot-icon/slot-icon";
import { Tooltip } from "#react/tooltip/tooltip";

/** The button's look; `data-current` is the place the person is in. */
const BUTTON = [
  "relative grid size-10 shrink-0 place-items-center rounded-[var(--radius-control)] text-muted outline-none",
  "transition-colors motion-reduce:transition-none hover:bg-default hover:text-foreground data-[pressed=true]:bg-default",
  "focus-visible:[outline-style:var(--focus-ring-style)] focus-visible:outline-(length:--focus-ring-width) focus-visible:-outline-offset-2 focus-visible:outline-focus",
  "data-[current=true]:bg-accent-soft data-[current=true]:text-accent-soft-foreground",
  "data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-(--disabled-opacity) data-[disabled=true]:hover:bg-transparent",
].join(" ");

/** One place of the rail. */
export function NavigationRailItem({
  label,
  icon,
  href,
  onPress,
  isCurrent = false,
  isDisabled = false,
  badge,
  shortcut,
  className,
}: NavigationRailItemProps): ReactElement {
  const link = useRef<HTMLAnchorElement>(null);
  // The key presses the link itself, so `href` follows the app's router and `onPress` runs, as a click would (ADR 0508).
  useShortcutActions(
    shortcut === undefined
      ? []
      : [
          {
            id: `navigation-rail:${href ?? label}`,
            label,
            shortcut,
            isDisabled,
            run: () => link.current?.click(),
          },
        ],
  );
  // Typed on its own so the literal survives the generic `omitUndefined`, which would widen it to `string`.
  const ariaCurrent: "page" | undefined = isCurrent ? "page" : undefined;
  // A zero or an empty string is no count.
  const count = badge === 0 || badge === "" ? undefined : badge;

  return (
    <Tooltip content={label} shortcut={shortcut} placement="end">
      <AriaLink
        ref={link}
        {...omitUndefined({
          // A disabled link is a span, which React Aria still hands the `href` attribute, so it is left off here.
          href: isDisabled ? undefined : href,
          onPress,
          "aria-current": ariaCurrent,
        })}
        isDisabled={isDisabled}
        data-current={isCurrent ? "true" : undefined}
        data-navigation-item={isDisabled ? undefined : ""}
        data-slot="navigation-rail-item"
        className={cn(BUTTON, className) ?? ""}
      >
        {isCurrent ? (
          // On the rail's start edge, 6 px out from the button; an element, not a ::before, so axe can measure the text.
          <span
            aria-hidden="true"
            data-slot="navigation-rail-marker"
            className="absolute inset-y-2.5 -start-1.5 w-0.75 rounded-[var(--radius-pill)] bg-current"
          />
        ) : null}
        <span className="sr-only">{label}</span>
        <Badge.Anchor>
          <span
            aria-hidden="true"
            data-slot="navigation-rail-icon"
            className="grid size-5 place-items-center"
          >
            {icon === undefined ? (
              <span
                data-initials={initialsOf(label)}
                className="grid size-5 place-items-center rounded-[var(--radius-control)] bg-default text-(length:--text-3xs) font-semibold before:content-[attr(data-initials)]"
              />
            ) : (
              <SlotIcon icon={icon} />
            )}
          </span>
          {count === undefined ? null : (
            <Badge tone="accent" size="sm" label={` (${count})`}>
              {count}
            </Badge>
          )}
        </Badge.Anchor>
      </AriaLink>
    </Tooltip>
  );
}
