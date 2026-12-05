/**
 * Stackra file contract:
 * Purpose: the web `AppHeader`: the console's top bar, a `header` element that is the page's banner landmark when it
 *          is a direct child of the shell. From the inline start it holds `startContent` (the button that opens the
 *          sidebar), the `title` (the app's name or logo), the `search` slot taking the room left over, `endContent`
 *          (the bar's actions) and the `userMenu`, so right-to-left mirrors the whole bar without a physical side
 *          written anywhere. `label` names the landmark and every other `header` attribute passes through. The
 *          `transparent` variant (a marketing site's) is sticky and see-through until the page scrolls, then takes the
 *          nav-bar material over a hairline (STA-2041). On a narrow bar the title gives way first, then the search
 *          (STA-3103): a string title truncates, a node title (breadcrumbs, a logo) shrinks only to its own minimum
 *          content, so a trail of breadcrumbs wraps and makes the bar taller, a logo keeps its width, and nothing is
 *          clipped, so a focus ring is never cut. The search slot has a 6rem basis, grows into spare room and shrinks
 *          after the title but 20 times as readily as the start button; the actions slot never shrinks.
 * Boundary: HeroUI has no application bar (its Navbar is HeroUI Pro's), so this is the documented adapted form on a
 *           flex row and theme tokens. It imports no other shell piece: each part is a node the app fills (ADR 0317
 *           decision 4). A string title is drawn as semibold text and truncated; any other node is drawn as it is. The
 *           title is not a heading, because the page's one `h1` is PageHeader's. A `header` inside `main`, `article` or
 *           `section` is not a banner, so a page that draws the bar there should leave `label` out: a name on a plain
 *           element is not allowed (ARIA 1.2).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3, decision 5: adapted form); ADR 0303 (decision 7); ADR 0317 (decisions 1, 4
 *          and 5); ADR 0165 (HeroUI v3 on web); WCAG 2.2 SC 1.3.1, 2.4.1 and 2.5.8.
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";
import type { AppHeaderProps } from "#react/app-header/app-header.props";
import { useIsScrolled } from "#react/hooks/use-is-scrolled";

/**
 * The top bar of the console: start slot, title, search, end slot and user menu, in that order from the inline start.
 * The search slot takes the room left over, so the end slot and the user menu stay at the inline end whether or not
 * there is a search. On a narrow bar the title gives way first (a string truncates, a node shrinks to its own minimum
 * content and may wrap), then the search; the end slot and the user menu stay on the bar. A bar whose fixed parts alone
 * are wider than the bar still overflows.
 */
export function AppHeader({
  title,
  search,
  startContent,
  endContent,
  userMenu,
  label,
  className,
  variant = "solid",
  ...rest
}: AppHeaderProps): ReactElement {
  const isScrolled = useIsScrolled();
  const isClear = variant === "transparent" && !isScrolled;
  // `search={isOpen && <Field />}` passes `false`: an empty slot must not reserve room.
  const hasSearch = search != null && search !== false && search !== "";
  return (
    <header
      {...rest}
      {...(isScrolled ? { "data-scrolled": "" } : {})}
      {...(label ? { "aria-label": label } : {})}
      data-variant={variant}
      className={cn(
        // The nav-bar role: solid in studio until the page scrolls under it, glass in front (ADR 0320 as amended).
        "flex min-h-14 items-center gap-3 border-b px-4 py-2 text-foreground",
        isClear ? "border-transparent bg-transparent" : "material-role-nav-bar border-separator",
        variant === "transparent" && "sticky top-0 z-(--z-sticky)",
        className,
      )}
    >
      {startContent}
      {title == null ? null : (
        <div
          data-slot="app-header-title"
          // The title gives way first (`shrink-100`; the search's is `shrink-20`). A string truncates; a node never
          // goes below its own minimum content and is never clipped, so a focus ring or a logo is whole (STA-3103).
          className={
            typeof title === "string" ? "min-w-0 shrink-100 truncate font-semibold" : "shrink-100"
          }
        >
          {title}
        </div>
      )}
      <div
        data-slot="app-header-search"
        // With a search it asks for 6rem, takes spare room and gives way after the title (`shrink-100`) but 20 times as
        // readily as the start slot's button (`shrink` 1), so that button is never crushed to feed it; empty, it is
        // the flexible gap (STA-3103).
        className={
          hasSearch
            ? "flex min-w-0 grow shrink-20 basis-24 items-center"
            : "flex min-w-0 flex-1 items-center"
        }
      >
        {search}
      </div>
      {endContent == null ? null : (
        <div data-slot="app-header-actions" className="flex shrink-0 items-center gap-1">
          {endContent}
        </div>
      )}
      {userMenu}
    </header>
  );
}
