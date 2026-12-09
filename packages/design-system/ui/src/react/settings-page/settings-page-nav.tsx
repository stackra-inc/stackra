/**
 * Stackra file contract:
 * Purpose: `SettingsPageNav`, the side menu of the web `SettingsPage`: a named `nav` landmark of grouped lists, each
 *          group under its own heading (which names the list), each section a React Aria `Link` drawn as HeroUI's
 *          ghost button with its icon, label and badge. The current section carries `aria-current="page"`, a filled
 *          track, bold text and a bar at its start; a `danger` group draws its heading, entries and bar in the danger
 *          colour. Every press on an entry passes `onEntryClick` first, in the capture phase, so the page can stop it
 *          (to ask about unsaved changes) before React Aria hands the link to the app's router.
 * Boundary: internal to `settings-page/`; no entry exports it. It is not `NavigationList` because that list follows a
 *           link the moment it is pressed and has no danger tone; this one keeps the same look (the ghost button, the
 *           start bar, the 40 px row) so a settings page and the app's sidebar read as one system. No router import:
 *           an `href` reaches the router through the nearest `RouterProvider`, and the page decides which entry is
 *           current. Each link's element is handed to `onLinkRef`, so the page can follow a link it held back.
 * Runtime: browser
 * Governing contract: ADR 0302 (decisions 3 and 5: adapted form); ADR 0303 (decisions 1, 5 and 7); ADR 0317
 *          (decision 3); WCAG 2.2 SC 1.3.1, 1.4.1, 2.4.7, 2.5.8 and 4.1.2; STA-3855.
 */
import { buttonVariants, cn } from "@heroui/react";
import { useId, type ReactElement } from "react";
import { Link as AriaLink } from "react-aria-components";

import type { SettingsPageGroup } from "#contracts/types/settings-page-group.type";
import type { SettingsPageSection } from "#contracts/types/settings-page-section.type";
import { omitUndefined } from "#core/functions/omit-undefined.function";
import { settingsSectionHrefOf } from "#core/functions/settings-section-href-of.function";
import { Chip } from "#react/chip/chip";
import { SlotIcon } from "#react/slot-icon/slot-icon";
import type { SettingsPageNavProps } from "#react/settings-page/settings-page-nav.props";

/** A zero or empty badge draws nothing. */
function hasBadge(badge: SettingsPageSection["badge"]): badge is string | number {
  return badge !== undefined && badge !== 0 && badge !== "";
}

/** Props of {@link Entry}. */
interface EntryProps extends Pick<SettingsPageNavProps, "routing" | "onEntryClick" | "onLinkRef"> {
  /** The section to draw. */
  readonly section: SettingsPageSection;
  /** True when it is the current section. */
  readonly isCurrent: boolean;
  /** True inside a danger group. */
  readonly isDanger: boolean;
}

/** One section of the menu. */
function Entry({
  section,
  isCurrent,
  isDanger,
  routing,
  onEntryClick,
  onLinkRef,
}: EntryProps): ReactElement {
  const href = settingsSectionHrefOf(section, routing);
  return (
    // The capture-phase listener sits on the row, so it runs before React Aria's own click handler on the link, and a
    // prevented click is neither followed by the browser nor handed to the router.
    <li className="relative grid" onClickCapture={(event) => onEntryClick(section, event)}>
      <AriaLink
        ref={(element) => onLinkRef(section.id, element)}
        {...omitUndefined({
          // A disabled link is a span, which React Aria still hands the `href` attribute, so it is left off here.
          href: section.isDisabled ? undefined : href,
          isDisabled: section.isDisabled,
          "aria-current": isCurrent ? ("page" as const) : undefined,
          "data-tone": isDanger ? "danger" : undefined,
        })}
        className={
          cn(
            buttonVariants({ variant: "ghost" }),
            // HeroUI's button is a fixed-height pill that never wraps; a row is neither, so `md:h-auto` also resets the
            // desktop height. 40 px is well over the 24 px target size (WCAG 2.5.8). NavigationList's row, unchanged.
            "h-auto min-h-10 w-full justify-start gap-3 whitespace-normal px-3 py-2 text-start md:h-auto",
            // The current entry: a filled track and bold text, plus the bar below, so it never rests on colour alone.
            "data-[current=true]:font-semibold data-[current=true]:[--button-bg-hover:var(--default-hover)] data-[current=true]:[--button-bg-pressed:var(--default-hover)] data-[current=true]:[--button-bg:var(--default)]",
            // A danger entry takes the danger colour for its text and icon; the group's heading says why in words.
            isDanger && "text-danger [--button-fg:var(--danger)]",
          ) ?? ""
        }
      >
        {isCurrent ? (
          // An element, not a ::before: axe cannot measure the contrast of text whose ancestor draws a pseudo-element.
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-y-2 start-0 w-1 rounded-[var(--radius-pill)]",
              isDanger ? "bg-danger" : "bg-accent",
            )}
          />
        ) : null}
        <SlotIcon icon={section.icon} />
        <span className="min-w-0 flex-1 truncate">{section.label}</span>
        {hasBadge(section.badge) ? (
          <Chip size="sm" variant="primary" tone={isDanger ? "danger" : "accent"}>
            {section.badge}
          </Chip>
        ) : null}
      </AriaLink>
    </li>
  );
}

/** Props of {@link Group}. */
interface GroupProps extends Omit<SettingsPageNavProps, "groups" | "label" | "className"> {
  /** The group to draw. */
  readonly group: SettingsPageGroup;
}

/** One group: its heading and the list it names. */
function Group({ group, currentId, ...entryProps }: GroupProps): ReactElement {
  const headingId = useId();
  const isDanger = group.tone === "danger";
  return (
    <div className={cn("grid gap-1", isDanger && "mt-3 border-t border-separator pt-3")}>
      {group.label === undefined ? null : (
        <span
          id={headingId}
          className={cn(
            "px-3 pt-2 pb-1 text-xs font-medium",
            isDanger ? "text-danger" : "text-muted",
          )}
        >
          {group.label}
        </span>
      )}
      <ul
        {...omitUndefined({ "aria-labelledby": group.label === undefined ? undefined : headingId })}
        className="grid gap-1"
      >
        {group.sections.map((section) => (
          <Entry
            key={section.id}
            section={section}
            isCurrent={section.id === currentId}
            isDanger={isDanger}
            {...entryProps}
          />
        ))}
      </ul>
    </div>
  );
}

/** The settings page's side menu: a named navigation landmark of grouped sections. */
export function SettingsPageNav({
  groups,
  label,
  className,
  ...groupProps
}: SettingsPageNavProps): ReactElement {
  return (
    <nav aria-label={label} className={className} data-slot="settings-page-nav">
      <div className="grid gap-2">
        {groups.map((group) => (
          <Group key={group.id} group={group} {...groupProps} />
        ))}
      </div>
    </nav>
  );
}
