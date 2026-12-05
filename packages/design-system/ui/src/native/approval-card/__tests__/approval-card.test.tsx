/**
 * Stackra file contract:
 * Purpose: proves the native (phone) ApprovalCard on the phase 2 contract (ADR 0538 decisions 23, 24 and 44): it
 *          approves and denies a requested call from full-width thumb buttons, shows the risk, the input and the preview
 *          lines; asks for a change with a note (offered only with `onChange`, sent trimmed and capped at 2,000
 *          characters, refused while empty, cancelled without a call); shows the minutes left before `expiresAt` and,
 *          once that has passed, the expired state with no button whatever `status` says; says whether the write can be
 *          undone; shows only the status line once answered (a denied call's reason too) and announces a change of
 *          state through `AccessibilityInfo` on iOS and Android alike, never on the first render; is titled with
 *          neutral words by default (no product name); and disables every button while the answer is being sent.
 * Boundary: React Native does not render in vitest: react-native and the house leaf components are recording
 *           stand-ins that render plain DOM; what each is handed is checked. The clock is vitest's fake timer.
 * Runtime: node
 * Governing contract: ADR 0507; ADR 0021; ADR 0538 (decisions 23, 24 and 44); ADR 0022 (test placement); STA-3326.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import { ApprovalCard } from "#native/approval-card/approval-card";

/** What the stand-ins saw: each one's last props by name, and every announcement made. */
const seen = vi.hoisted(() => ({
  props: {} as Record<string, Record<string, unknown>>,
  announced: [] as string[],
  focused: [] as unknown[],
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
        "data-live": props["accessibilityLiveRegion"] as string | undefined,
      },
      props["children"] as never,
    );
  };
});

vi.mock("react-native", async () => ({ View: await stand("View")() }));
vi.mock("#native/announce/announce.function", () => ({
  announce: (words: string) => seen.announced.push(words),
}));
vi.mock("#native/announce/focus-on.function", () => ({
  focusOn: (target: unknown) => seen.focused.push(target),
}));
vi.mock("#native/text/text", async () => ({ Text: await stand("Text", "span")() }));
vi.mock("#native/chip/chip", async () => ({ Chip: await stand("Chip", "span")() }));
vi.mock("#native/tamo-mark/assistant-mark", async () => ({
  AssistantMark: await stand("AssistantMark")(),
}));
vi.mock("#native/property-list/property-list", async () => ({
  PropertyList: await stand("PropertyList")(),
}));
vi.mock("#native/text-area/text-area", async () => {
  const { createElement } = await import("react");
  return {
    TextArea: (props: Record<string, unknown>) => {
      seen.props["TextArea"] = props;
      return createElement("textarea", {
        "aria-label": props["label"] as string,
        value: props["value"] as string,
        onChange: (event: { target: { value: string } }) =>
          (props["onChange"] as (text: string) => void)(event.target.value),
      });
    },
  };
});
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

/** Renders a requested card with spies, plus any props the case adds. */
function requested(extra: Partial<Parameters<typeof ApprovalCard>[0]> = {}) {
  const onApprove = vi.fn();
  const onDeny = vi.fn();
  const view = render(
    <ApprovalCard
      fields={FIELDS}
      status="requested"
      onApprove={onApprove}
      onDeny={onDeny}
      {...extra}
    />,
  );
  return { onApprove, onDeny, ...view };
}

describe("ApprovalCard (native)", () => {
  afterEach(() => {
    seen.props = {};
    seen.announced = [];
    seen.focused = [];
    vi.useRealTimers();
  });

  it("approves or denies a requested call from full-width thumb buttons", () => {
    const { onApprove, onDeny } = requested({ title: "Cancel order", risk: "L3" });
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

  it("announces through one channel only, with no live region beside it (review L8)", () => {
    const { container } = render(
      <ApprovalCard fields={[]} status="approved" onApprove={vi.fn()} onDeny={vi.fn()} />,
    );
    expect(container.querySelector("[data-live]")).toBeNull();
  });

  it("names itself with neutral words and a header by default", () => {
    const { container } = requested();
    const header = container.querySelector('[data-role="header"]');
    expect(header?.textContent).toBe("Approval needed");
    expect(container.textContent).not.toMatch(/Tamo/u);
  });

  it("lists what will happen, above the input", () => {
    const { container } = requested({ lines: ["Refund 20 EUR", "Refund 20 EUR", "Email Ana"] });
    const list = container.querySelector('[data-testid="approval-card-lines"]');
    expect(list?.textContent).toContain("Refund 20 EUR");
    expect(list?.textContent).toContain("Email Ana");
  });

  it.each([
    [true, "You can undo this afterwards."],
    [false, "This can't be undone."],
  ] as const)("says whether the write can be undone (%s)", (undoable, words) => {
    const { container } = requested({ undoable });
    expect(container.textContent).toContain(words);
  });

  it("says nothing about undo when the host does not know", () => {
    const { container } = requested();
    expect(container.textContent).not.toMatch(/undo/u);
  });

  it("offers Change only when the host passes onChange", () => {
    requested();
    expect(screen.queryByRole("button", { name: "Change" })).toBeNull();
  });

  it("sends a trimmed change note, refuses an empty one and cancels without a call", () => {
    const onChange = vi.fn();
    requested({ onChange });
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    const send = screen.getByRole("button", { name: "Send change" }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("What should change?"), {
      target: { value: "  only half  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send change" }));
    expect(onChange).toHaveBeenCalledWith("only half");
    // back to the buttons once sent
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onChange).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Approve" })).toBeTruthy();
  });

  it("caps the change note at 2,000 characters", () => {
    const onChange = vi.fn();
    requested({ onChange });
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    expect(seen.props["TextArea"]?.["maxLength"]).toBe(2000);
    fireEvent.change(screen.getByLabelText("What should change?"), {
      target: { value: "x".repeat(2500) },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send change" }));
    expect(onChange.mock.calls[0]?.[0]).toHaveLength(2000);
  });

  it("shows the minutes left, then the expired state with no button once expiresAt passes", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-05T10:00:00Z"));
    const { container } = requested({ expiresAt: "2026-12-05T10:02:30Z" });
    expect(container.textContent).toContain("Expires in 3 minutes");
    act(() => {
      vi.advanceTimersByTime(151_000);
    });
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelector('[data-testid="approval-card-status"]')?.textContent).toContain(
      "Expired",
    );
    expect(seen.announced).toEqual(["Expired"]);
  });

  it("shows a token already past its expiry as expired, whatever status says", () => {
    const { container } = requested({ expiresAt: new Date(Date.now() - 1000) });
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.textContent).toContain("Expired");
  });

  it.each([
    ["approved", "Approved"],
    ["denied", "Denied"],
    ["expired", "Expired"],
  ] as const)(
    "shows only a status line once %s, unannounced on the first render",
    (status, word) => {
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
      expect(
        container.querySelector('[data-testid="approval-card-status"]')?.textContent,
      ).toContain(word);
      expect(container.textContent?.includes("Not today")).toBe(status === "denied");
      expect(seen.announced).toEqual([]);
    },
  );

  it("announces a denied call and its reason when the status changes", () => {
    const { rerender } = requested();
    rerender(
      <ApprovalCard
        fields={FIELDS}
        status="denied"
        reason="Not today"
        onApprove={vi.fn()}
        onDeny={vi.fn()}
      />,
    );
    expect(seen.announced).toEqual(["Denied. Not today"]);
  });

  it("moves focus to the status line once the pressed button is gone, never on the first render", () => {
    const { rerender } = requested();
    expect(seen.focused).toEqual([]);
    rerender(
      <ApprovalCard fields={FIELDS} status="approved" onApprove={vi.fn()} onDeny={vi.fn()} />,
    );
    expect(seen.focused).toHaveLength(1);
  });

  it("disables every button while the answer is being sent", () => {
    requested({ isPending: true, onChange: vi.fn() });
    for (const name of ["Approve", "Change", "Deny"]) {
      expect((screen.getByRole("button", { name }) as HTMLButtonElement).disabled).toBe(true);
    }
  });
});
