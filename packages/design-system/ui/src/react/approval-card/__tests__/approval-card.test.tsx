/**
 * Stackra file contract:
 * Purpose: proves the web ApprovalCard approves and denies while requested, shows only a status line once approved,
 *          denied or expired, and disables both buttons while the answer is being sent; asks for a change with a note
 *          (offered only with `onChange`, sent trimmed, refused while empty, cancelled without a call); shows the
 *          minutes left before `expiresAt` and the expired state with no button once it has passed; says whether the
 *          write can be undone; lists what will happen; is titled with neutral words by default (no product name);
 *          and keeps the note field and values in their own direction
 *          right to left.
 *          Equal preview lines get distinct keys (review L12).
 * Boundary: jsdom with real HeroUI and React Aria; no run is answered, the callbacks are spies.
 * Runtime: browser
 * Governing contract: ADR 0507; ADR 0021; ADR 0022 (test placement); ADR 0538 (decisions 23, 24 and 44).
 */
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { I18nProvider } from "react-aria-components";

import { ApprovalCard } from "#react/approval-card/approval-card";

/** The input of the call under approval. */
const FIELDS = [{ label: "Order", value: "2048" }];

describe("ApprovalCard (web)", () => {
  it("approves or denies a requested call", () => {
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
    expect(screen.getByRole("region", { name: "Cancel order" })).toBeTruthy();
    expect(screen.getByText("2048")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(onApprove).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Deny" }));
    expect(onDeny).toHaveBeenCalledOnce();
  });

  it.each([
    ["approved", "Approved"],
    ["denied", "Denied"],
    ["expired", "Expired"],
  ] as const)("shows no buttons once %s", (status, word) => {
    render(
      <ApprovalCard
        fields={FIELDS}
        status={status}
        reason="Not today"
        onApprove={vi.fn()}
        onDeny={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Deny" })).toBeNull();
    expect(screen.getByText(word)).toBeTruthy();
    expect(screen.queryByText("Not today") !== null).toBe(status === "denied");
  });

  it("disables both buttons while the answer is being sent", () => {
    const onApprove = vi.fn();
    render(
      <ApprovalCard
        fields={FIELDS}
        status="requested"
        isPending
        onApprove={onApprove}
        onDeny={vi.fn()}
      />,
    );
    const approve = screen.getByRole("button", { name: "Approve" });
    expect(
      approve.hasAttribute("disabled") || approve.getAttribute("aria-disabled") === "true",
    ).toBe(true);
    fireEvent.click(approve);
    expect(onApprove).not.toHaveBeenCalled();
    const deny = screen.getByRole("button", { name: "Deny" });
    expect(deny.hasAttribute("disabled") || deny.getAttribute("aria-disabled") === "true").toBe(
      true,
    );
  });

  it("asks for a change with a note, offered only with onChange", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <ApprovalCard fields={FIELDS} status="requested" onApprove={vi.fn()} onDeny={vi.fn()} />,
    );
    expect(screen.queryByRole("button", { name: "Change" })).toBeNull();
    rerender(
      <ApprovalCard
        fields={FIELDS}
        status="requested"
        onApprove={vi.fn()}
        onDeny={vi.fn()}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    const note = screen.getByRole("textbox", { name: "What should change?" });
    const send = screen.getByRole("button", { name: "Send change" });
    expect(send.hasAttribute("disabled") || send.getAttribute("aria-disabled") === "true").toBe(
      true,
    );
    fireEvent.change(note, { target: { value: "  Refund half  " } });
    fireEvent.click(screen.getByRole("button", { name: "Send change" }));
    expect(onChange).toHaveBeenCalledWith("Refund half");
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(onChange).toHaveBeenCalledOnce();
  });

  it("shows the minutes left before it expires, then the expired state with no button", () => {
    const soon = new Date(Date.now() + 10 * 60_000).toISOString();
    const { rerender } = render(
      <ApprovalCard
        fields={FIELDS}
        status="requested"
        expiresAt={soon}
        onApprove={vi.fn()}
        onDeny={vi.fn()}
      />,
    );
    expect(screen.getByText("Expires in 10 minutes")).toBeTruthy();
    rerender(
      <ApprovalCard
        fields={FIELDS}
        status="requested"
        expiresAt={new Date(Date.now() - 1000)}
        onApprove={vi.fn()}
        onDeny={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    expect(screen.getByText("Expired")).toBeTruthy();
    expect(screen.getByRole("region").getAttribute("data-status")).toBe("expired");
  });

  it("is titled with neutral words by default, with no product name", () => {
    render(
      <ApprovalCard fields={FIELDS} status="requested" onApprove={vi.fn()} onDeny={vi.fn()} />,
    );
    expect(screen.getByRole("region", { name: "Approval needed" })).toBeTruthy();
    expect(screen.queryByText(/Tamo/)).toBeNull();
  });

  it("lists what will happen, each line in its own direction", () => {
    render(
      <ApprovalCard
        fields={FIELDS}
        lines={["Refund 40.00 SAR", "Email the customer"]}
        status="requested"
        onApprove={vi.fn()}
        onDeny={vi.fn()}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Refund 40.00 SAR",
      "Email the customer",
    ]);
    expect(items[0]?.getAttribute("dir")).toBe("auto");
  });

  it("says whether the write can be undone", () => {
    const { rerender } = render(
      <ApprovalCard
        fields={FIELDS}
        status="requested"
        undoable
        onApprove={vi.fn()}
        onDeny={vi.fn()}
      />,
    );
    expect(screen.getByText("You can undo this afterwards.")).toBeTruthy();
    rerender(
      <ApprovalCard
        fields={FIELDS}
        status="requested"
        undoable={false}
        onApprove={vi.fn()}
        onDeny={vi.fn()}
      />,
    );
    expect(screen.getByText("This can't be undone.")).toBeTruthy();
  });

  it("writes the note in the page's direction right to left", () => {
    render(
      <I18nProvider locale="ar">
        <ApprovalCard
          fields={[{ label: "الطلب", value: "١٠٤٢" }]}
          status="requested"
          onApprove={vi.fn()}
          onDeny={vi.fn()}
          onChange={vi.fn()}
        />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    // No dir of its own: a note that starts with a number or a Latin word keeps the page's right-to-left direction.
    expect(screen.getByRole("textbox").hasAttribute("dir")).toBe(false);
  });

  it("draws two equal lines with distinct keys", () => {
    const warn = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <ApprovalCard
        fields={[]}
        lines={["Same", "Same"]}
        status="requested"
        onApprove={vi.fn()}
        onDeny={vi.fn()}
      />,
    );
    expect(screen.getAllByText("Same")).toHaveLength(2);
    expect(warn.mock.calls.some((call) => String(call[0]).includes("same key"))).toBe(false);
    warn.mockRestore();
  });

  it("moves focus to the status line once the pressed button is gone", () => {
    const { rerender, container } = render(
      <ApprovalCard fields={FIELDS} status="requested" onApprove={vi.fn()} onDeny={vi.fn()} />,
    );
    screen.getByRole("button", { name: "Approve" }).focus();
    rerender(
      <ApprovalCard fields={FIELDS} status="approved" onApprove={vi.fn()} onDeny={vi.fn()} />,
    );
    expect(document.activeElement).toBe(
      container.querySelector('[data-slot="approval-card-status"]'),
    );
  });
});
