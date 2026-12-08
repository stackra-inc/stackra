/**
 * Stackra file contract:
 * Purpose: the web `Sidebar.MenuItem`: one place in a sidebar menu. The row holds the icon, an optional short code in a
 *          mono chip, the label, an optional status (the tone's shape and a spoken word) and quiet meta text, a badge or
 *          a shortcut, and an optional action that shows on hover and focus. Its height follows the sidebar's
 *          `density` (30 px rows when compact). The active place is a soft accent fill with
 *          the accent's own text colour (`accent-soft-foreground`, which keeps its contrast on every brand), medium
 *          weight and a bar at its start edge, so it never rests on colour alone; it is announced with
 *          `aria-current="page"`. Nested entries (children) form a sub-menu under an indent guide, folded by a chevron
 *          (or by the whole row when the entry leads nowhere itself); it opens on its own when it holds the active
 *          place, and the entry is then marked `aria-current="true"`. In the icon rail the label leaves the sight but
 *          stays the spoken name and becomes a tooltip, a badge becomes a dot on the icon, an entry with no icon shows a
 *          monogram, the sub-menu and the action hide, and a folding entry pressed there expands the sidebar to show
 *          its sub-menu.
 * Boundary: the row is a React Aria `Link` (an `href` reaches the app's router through `RouterProvider`, the house
 *           Link's seam) or a React Aria `Button` for an entry that only folds; HeroUI has no sidebar entry. The tooltip
 *           is always mounted and disabled outside the rail, so collapsing never remounts the row and focus stays on it.
 *           Each row carries `data-navigation-item` (AppShell's drawer closes on it) and `data-sidebar-focus` (the arrow
 *           keys of `Sidebar.Content`). The bar of the lit place is marked `data-slot="sidebar-menu-marker"` and the
 *           icon wrapper (the monogram in the rail included) `data-slot="sidebar-menu-icon"`, for a theme to select.
 *           The monogram's letters are CSS generated content from `data-initials`, never DOM text (STA-3480). The code is
 *           a left-to-right `bdi` and the meta a `bdi` of its own direction, marked `sidebar-menu-code` and
 *           `sidebar-menu-meta`; the status is the house StatusIndicator.
 * Runtime: browser
 * Governing contract: ADR 0305; ADR 0303 (decisions 1 and 7); ADR 0317 (decision 3); WCAG 2.2 SC 1.3.1, 1.4.1, 1.4.3,
 *          1.4.11, 2.4.7, 2.5.8 and 4.1.2; owner request 2026-10-29 (STA-1371); ADR 0537 (the hooks the line look
 *          selects); STA-3193; STA-3811 (the side panel's rows).
 */
import { cn } from "@heroui/react";
import { useShortcutActions } from "@stackra/shortcuts/react";
import { use, useId, useLayoutEffect, useRef, useState, type ReactElement } from "react";
import { Button as AriaButton, Link as AriaLink } from "react-aria-components";

import type { CollectionDensity } from "#contracts/enums/collection-density.enum";
import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { initialsOf } from "#core/functions/initials-of.function";
import { omitUndefined } from "#core/functions/omit-undefined.function";
import { useUiText } from "#react/hooks/use-ui-text";
import { Chip } from "#react/chip/chip";
import { Icon } from "#react/icon/icon";
import { SidebarContext } from "#react/sidebar/sidebar-context";
import { SidebarMenuDepthContext } from "#react/sidebar/sidebar-menu-depth-context";
import type { SidebarMenuItemProps } from "#react/sidebar/sidebar-menu-item.props";
import { ShortcutHint } from "#react/shortcut-hint/shortcut-hint";
import { SlotIcon } from "#react/slot-icon/slot-icon";
import { StatusIndicator } from "#react/status-indicator/status-indicator";
import { Tooltip } from "#react/tooltip/tooltip";

/** The row's look; `data-active` is the place the user is on, `data-ancestor` an entry that holds it. */
const ROW = [
  "relative flex w-full min-w-0 items-center gap-3 rounded-[var(--radius-control)] px-3 text-start text-sm text-foreground outline-none",
  "transition-colors motion-reduce:transition-none",
  "hover:bg-default focus-visible:[outline-style:var(--focus-ring-style)] focus-visible:outline-(length:--focus-ring-width) focus-visible:-outline-offset-2 focus-visible:outline-focus",
  "data-[pressed=true]:bg-default",
  "data-[active=true]:bg-accent-soft data-[active=true]:font-medium data-[active=true]:text-accent-soft-foreground",
  "data-[ancestor=true]:font-medium",
  "data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-(--disabled-opacity) data-[disabled=true]:hover:bg-transparent",
].join(" ");

/** A zero or empty badge draws nothing. */
const hasBadge = (badge: SidebarMenuItemProps["badge"]): badge is string | number =>
  badge !== undefined && badge !== 0 && badge !== "";

/** The row's height by density, top-level then nested, with the end slot and the sub-menu's chevron to match. */
const HEIGHT = Object.freeze({
  compact: ["min-h-7.5 gap-2", "min-h-7.5 gap-2", "h-7.5", "h-7.5", "top-0.75"],
  normal: ["min-h-9", "min-h-8", "h-9", "h-8", "top-1.5"],
  roomy: ["min-h-10", "min-h-9", "h-10", "h-9", "top-2"],
} as const satisfies Record<CollectionDensity, readonly [string, string, string, string, string]>);

/** One place of a sidebar menu. */
export function SidebarMenuItem({
  label,
  icon,
  href,
  onPress,
  isActive = false,
  isDisabled = false,
  badge,
  code,
  meta,
  status,
  shortcut,
  action,
  isOpen,
  defaultOpen,
  onOpenChange,
  children,
  className,
  ...rest
}: SidebarMenuItemProps): ReactElement {
  const t = useUiText();
  const sidebar = use(SidebarContext);
  const isRail = sidebar?.isRail ?? false;
  const [rowHeight, nestedHeight, endHeight, nestedEndHeight, chevronTop] =
    HEIGHT[sidebar?.density ?? "normal"];
  const depth = use(SidebarMenuDepthContext);
  const subId = useId();
  const subRef = useRef<HTMLUListElement>(null);
  const hasSub = children !== undefined && children !== null && children !== false;
  const [hasActiveChild, setHasActiveChild] = useState(false);
  const [ownOpen, setOwnOpen] = useState(defaultOpen ?? false);
  const open = isOpen ?? ownOpen;
  const setOpen = (next: boolean) => {
    setOwnOpen(next);
    onOpenChange?.(next);
  };

  // The sub-menu stays in the page while folded, so whether it holds the active place is read from it after each
  // render; the first time it does, an uncontrolled sub-menu opens to show it.
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- runs after every render on purpose; it sets state only on a change
  useLayoutEffect(() => {
    const found = subRef.current?.querySelector('[aria-current="page"]') != null;
    if (found === hasActiveChild) return;
    setHasActiveChild(found);
    if (found && isOpen === undefined && defaultOpen === undefined) setOwnOpen(true);
  });

  const isLink = href !== undefined || onPress !== undefined;
  // The key presses the row itself, so a link follows the app's router and a handler runs, as a click would (ADR 0508).
  const linkRef = useRef<HTMLAnchorElement>(null);
  useShortcutActions(
    isLink && shortcut !== undefined
      ? [
          {
            id: `sidebar:${href ?? label}`,
            label,
            shortcut,
            isDisabled,
            run: () => linkRef.current?.click(),
          },
        ]
      : [],
  );
  const isNested = depth > 0;
  const showBadge = hasBadge(badge);
  const rowClass = cn(
    ROW,
    isNested ? nestedHeight : rowHeight,
    isRail ? "min-h-10 justify-center gap-0 px-0" : "",
    // Room for the action and the sub-menu's chevron, which sit over the row's end.
    isRail
      ? ""
      : ["", "pe-9", "pe-16"][(action === undefined ? 0 : 1) + (hasSub && isLink ? 1 : 0)],
  );
  // In the rail the sub-menu is out of sight, so an entry holding the active place is drawn as the active place.
  const isLit = isActive || (isRail && hasActiveChild);
  const state = {
    "data-active": isLit ? "true" : undefined,
    "data-ancestor": !isLit && hasActiveChild ? "true" : undefined,
  };
  // Typed on its own so the literals survive the generic `omitUndefined`, which would widen them to `string`.
  const ariaCurrent: "page" | "true" | undefined = isActive
    ? "page"
    : hasActiveChild
      ? "true"
      : undefined;

  const content = (
    <>
      {isLit ? (
        // An element, not a ::before: axe cannot measure the contrast of text whose ancestor draws a pseudo-element.
        // In the folded strip the bar sits on the strip's own start edge, where the NavigationRail draws it.
        <span
          aria-hidden="true"
          data-slot="sidebar-menu-marker"
          className={cn(
            "absolute w-0.75 rounded-[var(--radius-pill)] bg-current",
            isRail ? "inset-y-2.5 -start-1.5" : "inset-y-1.5 start-0",
          )}
        />
      ) : null}
      {icon === undefined && (isNested || !isRail) ? null : (
        <span
          aria-hidden="true"
          data-slot="sidebar-menu-icon"
          className="relative grid size-5 shrink-0 place-items-center"
        >
          {icon === undefined ? (
            // The monogram is CSS generated content, not DOM text, so the row's name (its label) holds all its
            // visible text: axe's label-in-name rule counts aria-hidden text too (WCAG 2.5.3, STA-3480).
            <span
              data-initials={initialsOf(label)}
              className="grid size-5 place-items-center rounded-[var(--radius-control)] bg-default text-(length:--text-3xs) font-semibold before:content-[attr(data-initials)]"
            />
          ) : (
            <SlotIcon icon={icon} />
          )}
          {isRail && showBadge ? (
            <span className="absolute -end-1 -top-1 size-2 rounded-[var(--radius-pill)] bg-accent ring-2 ring-surface" />
          ) : null}
        </span>
      )}
      {code === undefined || isRail ? null : (
        <bdi
          dir="ltr"
          data-slot="sidebar-menu-code"
          className="shrink-0 rounded-[var(--radius-control-inner)] bg-surface-secondary px-1 font-mono text-xs text-muted"
        >
          {code}
        </bdi>
      )}
      <span className={isRail ? "sr-only" : "min-w-0 flex-1 truncate"}>{label}</span>
      {status === undefined || isRail ? null : (
        // The shape tells the tone apart without colour; the word is heard after the label.
        <StatusIndicator
          tone={status.tone}
          isAttention={status.isAttention ?? false}
          size="sm"
          className="shrink-0 gap-0"
        >
          <span className="sr-only">{` ${status.label}`}</span>
        </StatusIndicator>
      )}
      {meta === undefined || isRail ? null : (
        <bdi data-slot="sidebar-menu-meta" className="shrink-0 text-xs text-muted">
          {meta}
        </bdi>
      )}
      {showBadge ? (
        isRail ? (
          <span className="sr-only">{` (${badge})`}</span>
        ) : (
          <Chip size="sm" variant="soft" tone="accent" className="shrink-0">
            {badge}
          </Chip>
        )
      ) : null}
      {shortcut !== undefined && !isRail && !showBadge ? (
        <ShortcutHint keys={shortcut} isDecorative className="text-xs" />
      ) : null}
      {hasSub && !isLink && !isRail ? (
        <Icon
          name="chevron-down"
          className={cn(
            "size-4 shrink-0 text-muted transition-transform motion-reduce:transition-none",
            open ? "" : "-rotate-90 rtl:rotate-90",
          )}
        />
      ) : null}
    </>
  );

  const unfold = () => {
    if (isRail) sidebar?.setCollapsed(false);
    setOpen(isRail ? true : !open);
  };
  const row = isLink ? (
    <AriaLink
      ref={linkRef}
      {...omitUndefined({
        // A disabled link is a span, which React Aria still hands the `href` attribute, so it is left off here.
        href: isDisabled ? undefined : href,
        onPress,
        isDisabled,
        "aria-current": ariaCurrent,
      })}
      {...state}
      data-navigation-item={isDisabled ? undefined : ""}
      data-sidebar-focus=""
      className={rowClass ?? ""}
    >
      {content}
    </AriaLink>
  ) : (
    <AriaButton
      {...state}
      isDisabled={isDisabled}
      {...(hasSub ? { "aria-expanded": open && !isRail, "aria-controls": subId } : {})}
      data-sidebar-focus=""
      {...(hasSub ? { onPress: unfold } : {})}
      className={rowClass ?? ""}
    >
      {content}
    </AriaButton>
  );
  const hint = shortcut === undefined ? label : `${label} (${shortcut})`;

  return (
    <li
      {...rest}
      data-slot="sidebar-menu-item"
      className={cn("group/menu-item relative flex flex-col", className)}
    >
      <Tooltip content={hint} placement="end" isDisabled={!isRail}>
        {row}
      </Tooltip>
      {action === undefined || isRail ? null : (
        <span
          className={cn(
            "absolute end-1 top-0 flex items-center",
            isNested ? nestedEndHeight : endHeight,
            // Shown on hover and focus where a pointer can hover; always on a touch screen.
            "opacity-0 transition-opacity group-focus-within/menu-item:opacity-100 group-hover/menu-item:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100",
          )}
        >
          {action}
        </span>
      )}
      {hasSub && isLink && !isRail ? (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={subId}
          aria-label={t(UI_KEYS.ui.sidebar.sub_toggle, { label })}
          onClick={() => setOpen(!open)}
          className={cn(
            "absolute end-1 grid size-6 place-items-center rounded-[var(--radius-control)] text-muted outline-none",
            "hover:bg-default hover:text-foreground focus-visible:[outline-style:var(--focus-ring-style)] focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-focus",
            chevronTop,
            action === undefined ? "" : "end-8",
          )}
        >
          <Icon
            name="chevron-down"
            className={cn(
              "size-4 transition-transform motion-reduce:transition-none",
              open ? "" : "-rotate-90 rtl:rotate-90",
            )}
          />
        </button>
      ) : null}
      {hasSub ? (
        <SidebarMenuDepthContext value={depth + 1}>
          <ul
            ref={subRef}
            id={subId}
            hidden={!open || isRail}
            data-slot="sidebar-menu-sub"
            // The indent guide: a rule down the start side, under the parent's icon.
            className="ms-5 mt-0.5 flex flex-col gap-0.5 border-s border-separator ps-2"
          >
            {children}
          </ul>
        </SidebarMenuDepthContext>
      ) : null}
    </li>
  );
}
