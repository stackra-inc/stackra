/**
 * Stackra file contract:
 * Purpose: proves the native CursorLayer draws its surface, then a hidden overlay that ignores touches with one
 *          LiveCursor per collaborator at the viewport's screen position in their slot, hides the cursors while
 *          `isVisible` is false, and passes root props through.
 * Boundary: React Native and the LiveCursor are recording stand-ins; what reaches them is checked.
 * Runtime: node
 * Governing contract: ADR 0022 (test placement); ADR 0302 (decision 3); ADR 0270 (decision 6); STA-3422.
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";

import { presenceSlotOf } from "#core/functions/presence-slot-of.function";
import { CursorLayer } from "#native/cursor-layer/cursor-layer";

const seen = vi.hoisted(() => ({
  views: [] as Record<string, unknown>[],
  cursors: [] as Record<string, unknown>[],
}));

vi.mock("react-native", async () => {
  const { createElement } = await import("react");
  return {
    View: (props: Record<string, unknown>) => {
      seen.views.push(props);
      return createElement(
        "div",
        { "data-testid": props["testID"] as string | undefined },
        props["children"] as never,
      );
    },
  };
});
vi.mock("heroui-native", () => ({
  cn: (...names: unknown[]) => names.filter(Boolean).join(" "),
}));
vi.mock("#native/live-cursor/live-cursor", () => ({
  LiveCursor: (props: Record<string, unknown>) => {
    seen.cursors.push(props);
    return null;
  },
}));

const CURSORS = [
  { id: "p1", name: "Ada Lovelace", x: 10, y: 20, colorSlot: 2 },
  { id: "p2", name: "ليلى أحمد", x: 100, y: 50, message: "Editing", isIdle: true },
];

describe("CursorLayer (native)", () => {
  beforeEach(() => {
    seen.views = [];
    seen.cursors = [];
  });

  it("draws the surface and a hidden, touch-transparent overlay of cursors", () => {
    render(
      <CursorLayer cursors={CURSORS} testID="layer" className="flex-1">
        <span>Surface</span>
      </CursorLayer>,
    );
    expect(screen.getByText("Surface")).toBeTruthy();
    expect(seen.views[0]?.["className"]).toBe("relative flex-1");
    const overlay = seen.views[1] ?? {};
    expect(overlay["pointerEvents"]).toBe("none");
    expect(overlay["importantForAccessibility"]).toBe("no-hide-descendants");
    expect(seen.cursors.map((cursor) => [cursor["x"], cursor["y"], cursor["colorSlot"]])).toEqual([
      [10, 20, 2],
      [100, 50, presenceSlotOf("p2")],
    ]);
    expect(seen.cursors[1]?.["message"]).toBe("Editing");
    expect(seen.cursors[1]?.["isIdle"]).toBe(true);
  });

  it("applies the viewport's zoom and pan", () => {
    render(<CursorLayer cursors={CURSORS} viewport={{ x: 5, y: -10, zoom: 2 }} />);
    expect([seen.cursors[0]?.["x"], seen.cursors[0]?.["y"]]).toEqual([25, 30]);
  });

  it("draws no cursors while not visible", () => {
    render(<CursorLayer cursors={CURSORS} isVisible={false} />);
    expect(seen.cursors).toHaveLength(0);
    expect(seen.views).toHaveLength(1);
  });
});
