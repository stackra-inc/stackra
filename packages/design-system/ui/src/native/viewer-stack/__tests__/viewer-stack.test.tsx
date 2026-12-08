/**
 * Stackra file contract:
 * Purpose: proves the native ViewerStack: nothing while nobody else is here; the house AvatarGroup with three avatars
 *          by default, the small size and the stack's name; the counts of the people viewing and editing as text; and
 *          the caller's own name and limit.
 * Boundary: React Native does not render in vitest, so the AvatarGroup and Text are recording stand-ins.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3799 (the viewer stack).
 */
// @vitest-environment jsdom
import { render } from "@testing-library/react";
import type { ReactNode } from "react";

import { ViewerStack } from "#native/viewer-stack/viewer-stack";

const state = vi.hoisted(() => ({ groups: [] as Record<string, unknown>[] }));

vi.mock("react-native", async () => {
  const { createElement } = await import("react");
  return {
    View: (props: Record<string, unknown>) =>
      createElement("div", null, props["children"] as ReactNode),
  };
});
vi.mock("#native/avatar-group/avatar-group", () => ({
  AvatarGroup: (props: Record<string, unknown>) => {
    state.groups.push(props);
    return null;
  },
}));
vi.mock("#native/text/text", async () => {
  const { createElement } = await import("react");
  return {
    Text: (props: Record<string, unknown>) =>
      createElement("span", null, props["children"] as ReactNode),
  };
});

const VIEWERS = [
  { id: "1", name: "Sara Ali", isEditing: true },
  { id: "2", name: "Omar Khaled" },
  { id: "3", name: "Mona Saleh" },
  { id: "4", name: "Alan Turing" },
];

describe("ViewerStack (native)", () => {
  beforeEach(() => {
    state.groups = [];
  });

  it("draws nothing while nobody else is here", () => {
    const { container } = render(<ViewerStack viewers={[]} />);
    expect(container.firstChild).toBeNull();
    expect(state.groups).toHaveLength(0);
  });

  it("hands the AvatarGroup the people, three at most, small, under the stack's name, and writes the counts", () => {
    const { container } = render(<ViewerStack viewers={VIEWERS} />);
    expect(state.groups[0]).toMatchObject({
      items: VIEWERS,
      max: 3,
      size: "sm",
      label: "Also viewing",
    });
    expect(container.textContent).toBe("⁨4 viewing⁩ · ⁨1 editing⁩");
  });

  it("takes its own name and limit", () => {
    render(<ViewerStack viewers={VIEWERS} max={2} label="On this invoice" />);
    expect(state.groups[0]).toMatchObject({ max: 2, label: "On this invoice" });
  });
});
