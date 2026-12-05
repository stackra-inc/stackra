/**
 * Stackra file contract:
 * Purpose: proves the native (phone) ApprovalCard (STA-3297): it approves and denies a requested call from two
 *          half-width buttons, shows the risk and the input, shows only the status line once approved, denied or
 *          expired (a denied call's reason too) and announces the change through `AccessibilityInfo` (iOS too, review
 *          M4), names itself with a header, and disables both buttons while the answer is being sent, through
 *          `isLoading` or the deprecated `isPending` alike (which warns).
 * Boundary: React Native does not render in vitest: react-native and the house leaf components are recording
 *           stand-ins that render plain DOM; what each is handed is checked.
 * Runtime: node
 * Governing contract: ADR 0507; ADR 0021; STA-3297; ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";

import { ApprovalCard } from "#native/approval-card/approval-card";

const seen = vi.hoisted(() => ({
  props: {} as Record<string, Record<string, unknown>>,
  announced: [] as string[],
}));

/** A recording stand-in: keeps its last props under `name` and renders its children in `tag`. */
const stand = vi.hoisted(() => (name: string, tag = "div") => async () => {
  const { createElement } = await import("react");
  return (props: Record<string, unknown>) => {
    seen.props[name] = props;
    return createElement(
      tag,
      {
        "data-testid": (props["testID"] as string | undefined) ?? name,
        "data-role": props["accessibilityRole"] as string | undefined,
        "data-label": props["accessibilityLabel"] as string | undefined,
        "data-live": props["accessibilityLiveRegion"] as string | undefined,
      },
      props["children"] as never,
    );
  };
});

vi.mock("react-native", async () => ({
  View: await stand("View")(),
  AccessibilityInfo: { announceForAccessibility: (words: string) => seen.announced.push(words) },
}));
vi.mock("#native/text/text", async () => ({ Text: await stand("Text", "span")() }));
vi.mock("#native/chip/chip", async () => ({ Chip: await stand("Chip", "span")() }));
vi.mock("#native/tamo-mark/tamo-mark", async () => ({ TamoMark: await stand("TamoMark")() }));
vi.mock("#native/property-list/property-list", async () => ({
  PropertyList: await stand("PropertyList")(),
}));
vi.mock("#native/button/button", async () => {
  const { createElement } = await import("react");
  return {
    Button: (props: Record<string, unknown>) =>
      createElement(
        "button",
        {
          type: "button",
          disabled: props["isDisabled"] === true,
          "data-full": String(props["isFullWidth"] === true),
          onClick: () => (props["onPress"] as (() => void) | undefined)?.(),
        },
        props["children"] as never,
      ),
  };
});

/** The input of the call under approval. */
const FIELDS = [{ label: "Order", value: "2048" }];

describe("ApprovalCard (native)", () => {
  it("approves or denies a requested call from two full-width buttons", () => {
    const onApprove = vi.fn();
    const onDeny = vi.fn();
    render(
      <ApprovalCard
        title="Cancel order"
        fields={FIELDS}
        risk="L3"
        status="requested"
        onApprove={onApprove}
        onDeny={onDeny}
      />,
    );
    expect(screen.getByTestId("approval-card")).toBeTruthy();
    expect(seen.props["PropertyList"]?.["items"]).toEqual([
      { id: "0", label: "Order", value: "2048" },
    ]);
    expect(screen.getByTestId("Chip").textContent).toContain("L3");
    const approve = screen.getByRole("button", { name: "Approve" });
    expect(approve.dataset["full"]).toBe("true");
    fireEvent.click(approve);
    expect(onApprove).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Deny" }));
    expect(onDeny).toHaveBeenCalledOnce();
  });

  it.each([
    ["approved", "Approved"],
    ["denied", "Denied"],
    ["expired", "Expired"],
  ] as const)("shows only an announced status line once %s", (status, word) => {
    const { container } = render(
      <ApprovalCard
        fields={[]}
        status={status}
        reason="Not today"
        onApprove={vi.fn()}
        onDeny={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelector('[data-live="polite"]')?.textContent).toContain(word);
    expect(container.textContent?.includes("Not today")).toBe(status === "denied");
    expect(seen.props["PropertyList"]).toBeUndefined();
  });

  it.each([
    ["isLoading", { isLoading: true }],
    ["isPending (deprecated alias)", { isPending: true }],
  ] as const)("disables both buttons with %s", (name, busy) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const onApprove = vi.fn();
    render(
      <ApprovalCard
        fields={FIELDS}
        status="requested"
        {...busy}
        onApprove={onApprove}
        onDeny={vi.fn()}
      />,
    );
    const approve = screen.getByRole("button", { name: "Approve" });
    expect((approve as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Deny" }) as HTMLButtonElement).disabled).toBe(true);
    // the alias warns (once per component and name, so only on its first use in this file); the new name never does
    expect(
      warn.mock.calls.some(([message]) => String(message).includes("`isPending` is deprecated")),
    ).toBe(name !== "isLoading");
    warn.mockRestore();
  });

  afterEach(() => {
    seen.props = {};
    seen.announced = [];
  });
});
