/**
 * Stackra file contract:
 * Purpose: the web `PresenceBar`: who is working on this surface now, as overlapping Stackra Avatars, each ringed in
 *          the person's presence colour (the colour of their live cursor) with a status dot for active, idle or away,
 *          then a "+N" count for the rest; an optional "Show cursors" switch and the app's own controls follow.
 * Boundary: one named `group`. Each person is a button named "name, state" when `onMemberPress` is set (to follow
 *           them, or jump to their cursor), and a named image when it is not; the state is always in the name, so the
 *           dot is never colour alone. The overlap and the dot follow the reading direction (logical margins and
 *           `end-0`), so the bar mirrors in right-to-left. The ring and dot colours are theme variables set on each
 *           person, never a caller's style.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0165 (HeroUI v3 on web); ADR 0346 (decision 4); WCAG 2.2 SC 1.4.1,
 *          SC 2.4.7 and SC 4.1.2; STA-3422.
 */
import { cn } from "@heroui/react";
import type { CSSProperties, ReactElement } from "react";
import { Button as AriaButton } from "react-aria-components";

import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { PRESENCE_STATUS_TONE } from "#core/constants/presence-status-tone.constant";
import { STATUS_DOT_ROLE } from "#core/constants/status-dot-role.constant";
import { omitUndefined } from "#core/functions/omit-undefined.function";
import { presenceSlotOf } from "#core/functions/presence-slot-of.function";
import { Avatar } from "#react/avatar/avatar";
import { useUiText } from "#react/hooks/use-ui-text";
import { Switch } from "#react/switch/switch";
import type { PresenceBarProps } from "#react/presence-bar/presence-bar.props";

/** The words key of each presence state. */
const STATUS_KEY = Object.freeze({
  active: UI_KEYS.ui.presence_bar.status_active,
  idle: UI_KEYS.ui.presence_bar.status_idle,
  away: UI_KEYS.ui.presence_bar.status_away,
});

/** Each person after the first tucks under the one before, toward the start edge; a ring of the page separates them. */
const MEMBER =
  "relative inline-flex shrink-0 rounded-[var(--radius-pill)] ring-2 ring-(--presence-color) ring-offset-2 ring-offset-background [&:not(:first-child)]:-ms-1";

/** The theme's focus ring, as the sidebar and drawer handles draw it. */
const FOCUS =
  "rounded-[var(--radius-pill)] outline-none focus-visible:[outline-style:var(--focus-ring-style)] focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-offset-4 focus-visible:outline-focus";

/** Who is here now, with their state and cursor colour, plus a cursors switch and the app's controls. */
export function PresenceBar({
  members,
  label,
  max = 5,
  size = "sm",
  onMemberPress,
  isCursorsShown,
  onCursorsShownChange,
  children,
  className,
  ...rest
}: PresenceBarProps): ReactElement {
  const t = useUiText();
  const shown = members.slice(0, Math.max(0, max));
  const remaining = members.length - shown.length;

  return (
    <div
      {...rest}
      role="group"
      aria-label={label}
      data-slot="presence-bar"
      className={cn("inline-flex flex-wrap items-center gap-3", className)}
    >
      <ul data-slot="presence-bar-members" className="flex items-center ps-1">
        {shown.map((member) => {
          const status = member.status ?? "active";
          const name = t(UI_KEYS.ui.presence_bar.member, {
            name: member.name,
            status: t(STATUS_KEY[status]),
          });
          // The person's colour and their state's dot colour, as theme variables on the list item.
          const colours = {
            "--presence-color": `var(--chart-${presenceSlotOf(member.id, member.colorSlot)})`,
            "--presence-dot": `var(--${STATUS_DOT_ROLE[PRESENCE_STATUS_TONE[status]]})`,
          } as CSSProperties;
          const avatar = (
            <Avatar
              name={member.name}
              size={size}
              {...omitUndefined({ src: member.src })}
              {...(onMemberPress ? {} : { label: name })}
            />
          );
          return (
            <li
              key={member.id}
              data-slot="presence-bar-member"
              data-status={status}
              style={colours}
              className={MEMBER}
            >
              {onMemberPress ? (
                <AriaButton
                  aria-label={name}
                  onPress={() => onMemberPress(member.id)}
                  className={FOCUS}
                >
                  {avatar}
                </AriaButton>
              ) : (
                avatar
              )}
              <span
                aria-hidden
                data-slot="presence-bar-dot"
                className="absolute end-0 bottom-0 size-2.5 rounded-[var(--radius-pill)] border-2 border-background bg-(--presence-dot)"
              />
            </li>
          );
        })}
        {remaining > 0 ? (
          // Overlap the faces only when there are faces: with `max` 0 the count stands alone, with no pull.
          <li
            data-slot="presence-bar-more"
            className={shown.length === 0 ? "inline-flex shrink-0" : "inline-flex shrink-0 -ms-1"}
          >
            <Avatar
              size={size}
              label={t(UI_KEYS.ui.presence_bar.more_label, { count: remaining })}
              fallback={t(UI_KEYS.ui.presence_bar.more, { count: remaining })}
            />
          </li>
        ) : null}
      </ul>
      {onCursorsShownChange ? (
        <Switch
          size="sm"
          label={t(UI_KEYS.ui.presence_bar.show_cursors)}
          value={isCursorsShown ?? true}
          onChange={onCursorsShownChange}
        />
      ) : null}
      {children}
    </div>
  );
}
