/**
 * Stackra file contract:
 * Purpose: the web `Breadcrumbs` on HeroUI v3's Breadcrumbs: draws the shared contract's `items` as the trail from the
 *          root to the current page inside a named navigation landmark, and passes every other HeroUI Breadcrumbs prop
 *          (the separator included) through. On a narrow screen (narrower than `collapseBelow`, 640 px by default) a
 *          trail of three or more steps collapses into its overflow form (STA-3298): the first step, one "show more"
 *          button whose menu lists the hidden middle steps as links, and the current page. `collapse="always"` keeps
 *          that form at every width and `collapse="never"` never takes it.
 * Boundary: no styling of its own beyond letting the row wrap and the overflow button's focus ring; the look is
 *          HeroUI's, themed by `@stackra/tokens`. HeroUI's item draws its own HeroUI `Link`, which is the base of the
 *          `@stackra/ui` Link, so an `href` reaches the app's router through the same `RouterProvider` seam and the
 *          component imports no router; a hidden step's menu item is a React Aria menu link and goes through the same
 *          seam. React Aria marks the last item as the current page (`aria-current="page"`, not a link), so that item
 *          is given no `href` here. React Aria's list takes the landmark's name too, so both carry `label`. The
 *          overflow button is a real button between the first step and the current page in the DOM, so the tab order
 *          is the reading order; it is named by the `ui` catalogue's `breadcrumbs.more` phrase (its "…" is hidden from
 *          assistive technology), opens with Enter, Space or the arrow keys and closes with Escape back onto itself
 *          (React Aria's menu). Logical order and HeroUI's `rtl:rotate-180` separator mirror the trail right to left;
 *          no physical side is written. The width is the window's (`useMediaQuery`), so the server and a runtime
 *          without `matchMedia` draw the full trail. When the window crosses the threshold while focus is on a step that
 *          goes (or in the open menu), focus moves to the "show more" button on collapse and to the first step that
 *          was hidden on expand, never to the page's body (review L4).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 7); ADR 0313; ADR 0165 (HeroUI v3 on web); owner
 *          decision 6 of STA-350 (thin wrappers); STA-3298 (the collapsed form); ADR 0060 (right-to-left); WCAG 2.2
 *          SC 1.4.10, 2.1.1, 2.4.3 and 2.4.8.
 */
import {
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { Breadcrumbs as HeroBreadcrumbs } from "@heroui/react";

import { omitUndefined } from "#core/functions/omit-undefined.function";
import { UI_KEYS } from "#core/constants/ui-keys.constant";
import type { BreadcrumbItem } from "#contracts/types/breadcrumb-item.type";
import { Dropdown } from "#react/dropdown/dropdown";
import { useMediaQuery } from "#react/hooks/use-media-query";
import { useUiText } from "#react/hooks/use-ui-text";
import type { BreadcrumbsProps } from "#react/breadcrumbs/breadcrumbs.props";

/** The default width, in CSS pixels, below which a trail collapses: Tailwind's `sm` breakpoint, a phone's width. */
const NARROW_BELOW = 640;

/** The fewest steps a collapsed trail has to hide one: the first, at least one middle step and the current page. */
const FEWEST_TO_COLLAPSE = 3;

/** The overflow item's React key; a step's key is its app-given id, which never takes this reserved name. */
const OVERFLOW_KEY = "stackra-breadcrumbs-overflow";

/** The separator's class in HeroUI's theme: its size, its muted colour and its `rtl:rotate-180` mirroring. */
const SEPARATOR_CLASS = "breadcrumbs__separator";

/**
 * The separator after the overflow item, drawn as HeroUI draws its own after a step: the caller's `separator` (an
 * element gets HeroUI's separator class), else HeroUI's chevron, which turns to point left in a right-to-left trail.
 *
 * @param separator - the caller's separator, if any.
 * @returns the separator node, hidden from assistive technology as HeroUI's own.
 */
function separatorAfter(separator: ReactNode): ReactNode {
  if (separator == null || separator === false)
    return (
      // HeroUI's chevron path, so the overflow item's separator matches every other step's.
      <svg
        aria-hidden="true"
        className={SEPARATOR_CLASS}
        data-slot="breadcrumbs-separator"
        fill="none"
        height={16}
        role="presentation"
        viewBox="0 0 16 16"
        width={16}
      >
        <path
          clipRule="evenodd"
          d="M5.47 2.97a.75.75 0 0 1 1.06 0l4.5 4.5a.75.75 0 0 1 0 1.06l-4.5 4.5a.75.75 0 1 1-1.06-1.06L9.44 8 5.47 4.03a.75.75 0 0 1 0-1.06Z"
          fill="currentColor"
          fillRule="evenodd"
        />
      </svg>
    );
  return isValidElement<{ className?: string }>(separator)
    ? cloneElement(separator, {
        className: SEPARATOR_CLASS,
        "data-slot": "breadcrumbs-separator",
      } as {
        className: string;
      })
    : separator;
}

/**
 * The trail from the root to the current page. Every step but the last is a link; the last is the current page, drawn
 * as text and announced as such. On a narrow screen a trail of three or more steps shows its first step, a "show more"
 * button with the hidden steps in its menu, and the current page.
 */
export function Breadcrumbs({
  items,
  label: labelProp,
  className,
  collapse = "narrow",
  collapseBelow = NARROW_BELOW,
  separator,
  ...rest
}: BreadcrumbsProps): ReactElement {
  const t = useUiText();
  const label = labelProp ?? t(UI_KEYS.ui.breadcrumbs.label);
  // One pixel under the threshold, so a window exactly `collapseBelow` wide keeps the full trail.
  const isNarrow = useMediaQuery(`(max-width: ${collapseBelow - 1}px)`);
  const isCollapsed =
    items.length >= FEWEST_TO_COLLAPSE &&
    (collapse === "always" || (collapse === "narrow" && isNarrow));

  // Where focus was when the trail changes form (review L4): inside the trail, or in the overflow menu's popover.
  const nav = useRef<HTMLElement>(null);
  const hadFocus = useRef(false);
  const menuOpen = useRef(false);
  const wasCollapsed = useRef(isCollapsed);
  // Focus inside the trail is tracked with native listeners, since a node that unmounts takes focus with it.
  useEffect(() => {
    const root = nav.current;
    if (root === null) return;
    const enter = () => {
      hadFocus.current = true;
    };
    const leave = (event: FocusEvent) => {
      const next = event.relatedTarget as Node | null;
      if (root.contains(next)) return;
      if (next !== null) {
        hadFocus.current = false;
        return;
      }
      // Focus went nowhere: a click on the page (the step is still there) clears it after this task; a step removed
      // by the form change (some browsers blur it) keeps it, and the layout effect has run by then.
      const left = event.target as Node;
      setTimeout(() => {
        if (left.isConnected) hadFocus.current = false;
      }, 0);
    };
    root.addEventListener("focusin", enter);
    root.addEventListener("focusout", leave);
    return () => {
      root.removeEventListener("focusin", enter);
      root.removeEventListener("focusout", leave);
    };
  }, []);
  useLayoutEffect(() => {
    if (wasCollapsed.current === isCollapsed) return;
    wasCollapsed.current = isCollapsed;
    const root = nav.current;
    const lost = hadFocus.current || menuOpen.current;
    menuOpen.current = false;
    if (root === null || !lost) return;
    // React Aria draws the trail's items in a pass after this commit, so the new form is looked up a task later.
    const timer = setTimeout(() => {
      // Focus that stayed on a step that is still drawn is left alone; only focus whose node went is moved.
      if (root.contains(document.activeElement)) return;
      const focusable = [...root.querySelectorAll<HTMLElement>("a[href], [role='link'], button")];
      // Collapsed: the "show more" button, which now holds the hidden steps. Expanded: the first step that was hidden.
      const target = isCollapsed
        ? root.querySelector<HTMLElement>("[data-slot='breadcrumbs-more']")
        : (focusable[1] ?? focusable[0]);
      target?.focus();
    }, 0);
    return () => clearTimeout(timer);
  }, [isCollapsed]);

  /** One step; the last is the current page, given no link. */
  const step = (item: BreadcrumbItem, index: number) => (
    // A key only, no `id`: HeroUI spreads an item's props onto its link, so an `id` would become a DOM id.
    <HeroBreadcrumbs.Item
      key={item.id}
      {...(index === items.length - 1
        ? {}
        : omitUndefined({ href: item.href, onPress: item.onPress }))}
    >
      {item.label}
    </HeroBreadcrumbs.Item>
  );

  // The middle steps the overflow menu holds: all but the first and the current page.
  const hidden = isCollapsed ? items.slice(1, -1) : [];
  const overflow = (
    <HeroBreadcrumbs.Item key={OVERFLOW_KEY}>
      {/* A function child: HeroUI draws it as it is, with no link around the button and no separator of its own. */}
      {() => (
        <>
          <Dropdown
            onOpenChange={(isOpen: boolean) => {
              menuOpen.current = isOpen;
            }}
          >
            <Dropdown.Trigger
              data-slot="breadcrumbs-more"
              aria-label={t(UI_KEYS.ui.breadcrumbs.more)}
              className="breadcrumbs__link px-1 outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <span aria-hidden="true">…</span>
            </Dropdown.Trigger>
            <Dropdown.Menu
              // A step with only `onPress` is pressed here; one with `href` is followed by React Aria after this.
              onAction={(key) => hidden.find((item) => item.id === key)?.onPress?.()}
            >
              {hidden.map((item) => (
                <Dropdown.Item key={item.id} id={item.id} {...omitUndefined({ href: item.href })}>
                  {item.label}
                </Dropdown.Item>
              ))}
            </Dropdown.Menu>
          </Dropdown>
          {separatorAfter(separator)}
        </>
      )}
    </HeroBreadcrumbs.Item>
  );

  const first = items[0];
  const last = items.at(-1);
  return (
    <nav ref={nav} aria-label={label} {...(isCollapsed ? { "data-collapsed": "" } : {})}>
      <HeroBreadcrumbs
        {...rest}
        {...(separator === undefined ? {} : { separator })}
        aria-label={label}
        // HeroUI's row does not wrap, so a long trail would scroll sideways in a narrow column (WCAG 1.4.10).
        className={["flex-wrap", className].filter(Boolean).join(" ")}
      >
        {isCollapsed && first !== undefined && last !== undefined
          ? [step(first, 0), overflow, step(last, items.length - 1)]
          : items.map(step)}
      </HeroBreadcrumbs>
    </nav>
  );
}
