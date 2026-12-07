/**
 * Stackra file contract:
 * Purpose: proves the web PresenceBar is one named group of people named "name, state", shows `max` of them and a
 *          named "+N" count, rings each in their slot colour with a state dot, makes them buttons only with
 *          `onMemberPress`, keeps the count unpulled when `max` is 0, draws the "Show cursors" switch only with its
 *          handler, renders the app's controls, and passes root props through.
 * Boundary: jsdom with real HeroUI and React Aria; the theme CSS is not loaded, so colours are checked by variable.
 * Runtime: browser
 * Governing contract: ADR 0022 (test placement); ADR 0302 (decision 3); ADR 0346 (decision 4); WCAG 2.2 SC 1.4.1;
 *          STA-3422.
 */
// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { vi } from "vitest";

import { presenceSlotOf } from "#core/functions/presence-slot-of.function";
import { PresenceBar } from "#react/presence-bar/presence-bar";

const TEAM = [
  { id: "u1", name: "Ada Lovelace", colorSlot: 1 },
  { id: "u2", name: "ليلى أحمد", status: "idle" as const },
  { id: "u3", name: "Grace Hopper", status: "away" as const, src: "/grace.png" },
  { id: "u4", name: "Omar Khaled" },
  { id: "u5", name: "Mona Saleh" },
  { id: "u6", name: "Alan Turing" },
  { id: "u7", name: "Sara Nasser" },
];

describe("PresenceBar (web)", () => {
  it("is a named group of people named with their state, and a named +N count", () => {
    render(<PresenceBar members={TEAM} max={3} label="People in this design" />);
    const group = screen.getByRole("group", { name: "People in this design" });
    const images = within(group).getAllByRole("img");
    expect(images.map((node) => node.getAttribute("aria-label"))).toEqual([
      "Ada Lovelace, Active",
      "ليلى أحمد, Idle",
      "Grace Hopper, Away",
      "4 more people",
    ]);
    expect(images[3]?.textContent).toBe("+4");
  });

  it("rings each person in their slot colour and dots their state", () => {
    const { container } = render(<PresenceBar members={TEAM.slice(0, 2)} label="Here" />);
    const items = [...container.querySelectorAll<HTMLElement>('[data-slot="presence-bar-member"]')];
    expect(items[0]?.style.getPropertyValue("--presence-color")).toBe("var(--chart-1)");
    expect(items[0]?.style.getPropertyValue("--presence-dot")).toBe("var(--success)");
    expect(items[1]?.style.getPropertyValue("--presence-color")).toBe(
      `var(--chart-${presenceSlotOf("u2")})`,
    );
    expect(items[1]?.style.getPropertyValue("--presence-dot")).toBe("var(--warning)");
    expect(items[1]?.dataset["status"]).toBe("idle");
    expect(container.querySelectorAll('[data-slot="presence-bar-dot"]')).toHaveLength(2);
  });

  it("makes each person a button that reports its id when onMemberPress is set", () => {
    const onMemberPress = vi.fn();
    render(<PresenceBar members={TEAM.slice(0, 2)} label="Here" onMemberPress={onMemberPress} />);
    fireEvent.click(screen.getByRole("button", { name: "ليلى أحمد, Idle" }));
    expect(onMemberPress).toHaveBeenCalledWith("u2");
    expect(screen.getAllByRole("button")).toHaveLength(2);
  });

  it("has no buttons and no switch without their handlers, and defaults max to five", () => {
    render(<PresenceBar members={TEAM} label="Here" />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.getByRole("img", { name: "2 more people" })).toBeTruthy();
  });

  it("does not pull the count over a face when max is 0", () => {
    const { container } = render(<PresenceBar members={TEAM} max={0} label="Here" />);
    const more = container.querySelector<HTMLElement>('[data-slot="presence-bar-more"]');
    expect(more?.className).not.toContain("-ms-1");
  });

  it("draws the Show cursors switch and reports its changes", () => {
    const onCursorsShownChange = vi.fn();
    render(
      <PresenceBar
        members={TEAM.slice(0, 1)}
        label="Here"
        isCursorsShown
        onCursorsShownChange={onCursorsShownChange}
      />,
    );
    const toggle = screen.getByRole("switch", { name: "Show cursors" });
    expect((toggle as HTMLInputElement).checked).toBe(true);
    fireEvent.click(toggle);
    expect(onCursorsShownChange).toHaveBeenCalledWith(false);
  });

  it("renders the app's controls and passes root props through", () => {
    render(
      <PresenceBar members={[]} label="Here" className="mine" data-testid="bar">
        <button type="button">Share</button>
      </PresenceBar>,
    );
    const bar = screen.getByTestId("bar");
    expect(bar.className).toContain("mine");
    expect(within(bar).getByRole("button", { name: "Share" })).toBeTruthy();
  });
});
