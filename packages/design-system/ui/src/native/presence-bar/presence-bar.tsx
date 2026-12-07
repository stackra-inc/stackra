/**
 * Stackra file contract:
 * Purpose: the native `PresenceBar`: who is working on this surface now, as overlapping Stackra Avatars, each ringed in
 *          the person's presence colour (the colour of their live cursor) with a status dot for active, idle or away,
 *          then a "+N" count for the rest; an optional "Show cursors" switch and the app's own controls follow.
 * Boundary: with `onMemberPress`, the row is a toolbar named by `label` and each person is a button VoiceOver and
 *           TalkBack read as "name, state", and a press plays a light haptic; without it, the people read as one
 *           image: the label, then each "name, state" and how many more. The state is always said, so the dot is
 *           never colour alone. The overlap and the dot use logical edges (`-ms-1`, `end-0`), so the bar mirrors in
 *           right-to-left. Colours are the theme's `chart-<slot>` and status roles, read through Uniwind, so they
 *           follow light and dark.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0312; ADR 0346 (decision 4); WCAG 2.2 SC 1.4.1 and SC 4.1.2;
 *          STA-3422.
 */
import { cn } from "heroui-native";
import { Pressable, View } from "react-native";
import type { ReactElement } from "react";
import { useCSSVariable } from "uniwind";

import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { PRESENCE_STATUS_TONE } from "#core/constants/presence-status-tone.constant";
import { STATUS_DOT_ROLE } from "#core/constants/status-dot-role.constant";
import { listFormatOf } from "#core/functions/list-format-of.function";
import { presenceSlotOf } from "#core/functions/presence-slot-of.function";
import { useUiText } from "#react/hooks/use-ui-text";
import { Avatar } from "#native/avatar/avatar";
import { useDesignSystem } from "#native/design-system-provider/use-design-system";
import { haptics } from "#native/haptics/haptics";
import { Switch } from "#native/switch/switch";
import type { PresenceBarProps } from "#native/presence-bar/presence-bar.props";

/** The words key of each presence state. */
const STATUS_KEY = Object.freeze({
  active: UI_KEYS.ui.presence_bar.status_active,
  idle: UI_KEYS.ui.presence_bar.status_idle,
  away: UI_KEYS.ui.presence_bar.status_away,
});

/** The theme colours the bar reads: the five presence slots, then the three status dot roles. */
const VARIABLES = [
  "--color-chart-1",
  "--color-chart-2",
  "--color-chart-3",
  "--color-chart-4",
  "--color-chart-5",
  `--color-${STATUS_DOT_ROLE.success}`,
  `--color-${STATUS_DOT_ROLE.warning}`,
  `--color-${STATUS_DOT_ROLE.default}`,
] as const;

/** Where each status role's colour sits in `VARIABLES`. */
const DOT_INDEX = Object.freeze({ success: 5, warning: 6, default: 7 } as const);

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
  const { locale } = useDesignSystem();
  const colours = useCSSVariable([...VARIABLES]).map((value) =>
    value === undefined ? undefined : String(value),
  );
  const shown = members.slice(0, Math.max(0, max));
  const remaining = members.length - shown.length;
  const more =
    remaining > 0 ? t(UI_KEYS.ui.presence_bar.more_label, { count: remaining }) : undefined;

  const people = shown.map((member) => {
    const status = member.status ?? "active";
    const name = t(UI_KEYS.ui.presence_bar.member, {
      name: member.name,
      status: t(STATUS_KEY[status]),
    });
    const ring = colours[presenceSlotOf(member.id, member.colorSlot) - 1];
    const dot = colours[DOT_INDEX[PRESENCE_STATUS_TONE[status]]];
    return { member, name, ring, dot };
  });

  // Without buttons the people are one image; its name lists each person with their state, then the count.
  const names = people.map((person) => person.name);
  if (more) names.push(more);
  // shortcut: a comma join where Hermes lacks Intl.ListFormat; drop the fallback once every engine has it.
  const list =
    typeof Intl.ListFormat === "function"
      ? listFormatOf(locale, { type: "conjunction" }).format(names)
      : names.join(", ");
  const summary = t(UI_KEYS.ui.presence_bar.summary, { label, names: list });

  return (
    <View {...rest} className={cn("flex-row flex-wrap items-center gap-3", className) ?? ""}>
      <View
        className="flex-row items-center ps-1"
        {...(onMemberPress
          ? // A named toolbar, like the native Pagination: iOS and Android read the bar's label as the group's name
            // while each person stays a separate button inside it.
            { accessibilityRole: "toolbar" as const, accessibilityLabel: label }
          : { accessible: true, accessibilityRole: "image" as const, accessibilityLabel: summary })}
      >
        {people.map(({ member, name, ring, dot }, index) => {
          const face = (
            <View
              className="rounded-[var(--radius-pill)] border-2 bg-background p-0.5"
              style={ring ? { borderColor: ring } : undefined}
            >
              <Avatar name={member.name} size={size} {...(member.src ? { src: member.src } : {})} />
              <View
                className="absolute end-0 bottom-0 size-2.5 rounded-[var(--radius-pill)] border-2 border-background"
                style={dot ? { backgroundColor: dot } : undefined}
              />
            </View>
          );
          return (
            <View
              key={member.id}
              // One id per person (ids are unique in `members`), so two people in the same state never collide.
              testID={`presence-bar-member-${member.id}`}
              className={index === 0 ? "" : "-ms-1"}
            >
              {onMemberPress ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={name}
                  onPress={() => {
                    haptics.play("light");
                    onMemberPress(member.id);
                  }}
                >
                  {face}
                </Pressable>
              ) : (
                face
              )}
            </View>
          );
        })}
        {remaining > 0 ? (
          <View className={shown.length === 0 ? "" : "-ms-1"}>
            <Avatar
              size={size}
              {...(onMemberPress && more ? { label: more } : {})}
              fallback={t(UI_KEYS.ui.presence_bar.more, { count: remaining })}
            />
          </View>
        ) : null}
      </View>
      {onCursorsShownChange ? (
        <Switch
          label={t(UI_KEYS.ui.presence_bar.show_cursors)}
          value={isCursorsShown ?? true}
          onChange={onCursorsShownChange}
        />
      ) : null}
      {children}
    </View>
  );
}
