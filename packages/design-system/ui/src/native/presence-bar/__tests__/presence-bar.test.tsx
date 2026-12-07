/**
 * Stackra file contract:
 * Purpose: proves the native PresenceBar reads as one image (the label, each "name, state" and the count) without
 *          `onMemberPress`, and with it as a named toolbar of one button per person, each with its own test id (a
 *          light haptic and the id on press); rings each person in their slot colour with a state dot; draws the
 *          "Show cursors" switch only with its handler; and renders the app's controls.
 * Boundary: React Native, the Avatar, the Switch, haptics and uniwind are recording stand-ins that render plain DOM.
 * Runtime: node
 * Governing contract: ADR 0022 (test placement); ADR 0302 (decision 3); ADR 0346 (decision 4); WCAG 2.2 SC 1.4.1;
 *          STA-3422.
 */
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";

import { presenceSlotOf } from "#core/functions/presence-slot-of.function";
import { PresenceBar } from "#native/presence-bar/presence-bar";

const seen = vi.hoisted(() => ({
  views: [] as Record<string, unknown>[],
  avatars: [] as Record<string, unknown>[],
  switches: [] as Record<string, unknown>[],
  played: [] as string[],
}));

vi.mock("react-native", async () => {
  const { createElement } = await import("react");
  return {
    View: (props: Record<string, unknown>) => {
      seen.views.push(props);
      return createElement("div", null, props["children"] as never);
    },
    Pressable: (props: Record<string, unknown>) =>
      createElement(
        "button",
        {
          type: "button",
          "aria-label": props["accessibilityLabel"] as string,
          onClick: () => (props["onPress"] as () => void)(),
        },
        props["children"] as never,
      ),
  };
});
vi.mock("heroui-native", () => ({
  cn: (...names: unknown[]) => names.filter(Boolean).join(" "),
}));
vi.mock("uniwind", () => ({
  useCSSVariable: (names: string[]) => names.map((n) => `value(${n})`),
}));
vi.mock("#native/avatar/avatar", () => ({
  Avatar: (props: Record<string, unknown>) => {
    seen.avatars.push(props);
    return null;
  },
}));
vi.mock("#native/switch/switch", () => ({
  Switch: (props: Record<string, unknown>) => {
    seen.switches.push(props);
    return null;
  },
}));
vi.mock("#native/haptics/haptics", () => ({
  haptics: { play: (kind: string) => seen.played.push(kind) },
}));
vi.mock("#native/design-system-provider/use-design-system", () => ({
  useDesignSystem: () => ({ locale: "en" }),
}));

const TEAM = [
  { id: "u1", name: "Ada Lovelace", colorSlot: 1 },
  { id: "u2", name: "ليلى أحمد", status: "idle" as const },
  { id: "u3", name: "Grace Hopper", status: "away" as const, src: "https://x.test/g.png" },
  { id: "u4", name: "Omar Khaled" },
];

describe("PresenceBar (native)", () => {
  beforeEach(() => {
    seen.views = [];
    seen.avatars = [];
    seen.switches = [];
    seen.played = [];
  });

  it("reads as one image naming each person with their state and the count", () => {
    render(<PresenceBar members={TEAM} max={3} label="In this design" />);
    const row = seen.views.find((view) => view["accessibilityRole"] === "image") ?? {};
    expect(row["accessibilityLabel"]).toBe(
      "In this design: Ada Lovelace, Active, ليلى أحمد, Idle, Grace Hopper, Away, and 1 more person",
    );
    expect(seen.avatars.map((props) => props["name"] ?? props["fallback"])).toEqual([
      "Ada Lovelace",
      "ليلى أحمد",
      "Grace Hopper",
      "+1",
    ]);
    expect(seen.avatars[2]?.["src"]).toBe("https://x.test/g.png");
    expect(screen.queryByRole("button")).toBeNull();
    expect(seen.switches).toHaveLength(0);
  });

  it("rings each person in their slot colour and dots their state", () => {
    render(<PresenceBar members={TEAM.slice(0, 2)} label="Here" />);
    const styles = seen.views.map((view) => view["style"]).filter(Boolean);
    expect(styles).toEqual([
      { borderColor: "value(--color-chart-1)" },
      { backgroundColor: "value(--color-success)" },
      { borderColor: `value(--color-chart-${presenceSlotOf("u2")})` },
      { backgroundColor: "value(--color-warning)" },
    ]);
  });

  it("makes each person a named button with a haptic when onMemberPress is set", () => {
    const pressed: string[] = [];
    render(
      <PresenceBar members={TEAM} max={3} label="Here" onMemberPress={(id) => pressed.push(id)} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Grace Hopper, Away" }));
    expect(pressed).toEqual(["u3"]);
    expect(seen.played).toEqual(["light"]);
    expect(seen.avatars.at(-1)?.["label"]).toBe("1 more person");
    // The row is a toolbar named by the label, so VoiceOver and TalkBack read the bar's name.
    const row = seen.views.find((view) => view["accessibilityRole"] === "toolbar") ?? {};
    expect(row["accessibilityLabel"]).toBe("Here");
    // Each person has their own test id.
    const ids = seen.views.map((view) => view["testID"]).filter(Boolean);
    expect(ids).toEqual([
      "presence-bar-member-u1",
      "presence-bar-member-u2",
      "presence-bar-member-u3",
    ]);
  });

  it("draws the Show cursors switch with its handler, and the app's controls", () => {
    const changes: boolean[] = [];
    render(
      <PresenceBar
        members={[]}
        label="Here"
        isCursorsShown={false}
        onCursorsShownChange={(shown) => changes.push(shown)}
      >
        <span>Share</span>
      </PresenceBar>,
    );
    expect(seen.switches[0]?.["label"]).toBe("Show cursors");
    expect(seen.switches[0]?.["value"]).toBe(false);
    const onChange = (seen.switches[0] ?? {})["onChange"] as (value: boolean) => void;
    onChange(true);
    expect(changes).toEqual([true]);
    expect(screen.getByText("Share")).toBeTruthy();
  });
});
