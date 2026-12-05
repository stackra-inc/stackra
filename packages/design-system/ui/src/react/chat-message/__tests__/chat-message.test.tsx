/**
 * Stackra file contract:
 * Purpose: proves the web ChatMessage reads its author first, puts the person's turn in a bubble, and shows the
 *          "Thinking…" shimmer while the assistant has not written.
 *          The `text` data prop and `data-loading` (STA-3317): plain text as data draws in its own direction.
 *          Loading content and the loading word (STA-2998).
 * Boundary: jsdom.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-1371.
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";

import { ChatMessage } from "#react/chat-message/chat-message";

describe("ChatMessage (web)", () => {
  it("reads the author before the person's text", () => {
    const { container } = render(<ChatMessage from="user">Book a table for four</ChatMessage>);
    expect(container.textContent).toBe("YouBook a table for four");
    expect(container.querySelector("[data-from='user']")).toBeTruthy();
  });

  it("draws the assistant's avatar, actions and a custom author name", () => {
    render(
      <ChatMessage
        from="assistant"
        authorLabel="Stackra assistant"
        avatar={<span data-testid="avatar" />}
        actions={<button type="button">Copy</button>}
      >
        Done.
      </ChatMessage>,
    );
    expect(screen.getByText("Stackra assistant")).toBeTruthy();
    expect(screen.getByTestId("avatar")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy" })).toBeTruthy();
  });

  it("shimmers while loading", () => {
    render(
      <ChatMessage from="assistant" isLoading>
        ignored
      </ChatMessage>,
    );
    expect(screen.getByRole("status").textContent).toBe("Thinking…");
    expect(screen.queryByText("ignored")).toBeNull();
  });

  it("draws plain text given as data in its own direction, and marks loading", () => {
    const { container, rerender } = render(<ChatMessage from="assistant" text="الطلب يُشحن غدًا" />);
    expect(screen.getByText("الطلب يُشحن غدًا").getAttribute("dir")).toBe("auto");
    expect(container.querySelector("[data-slot=chat-message]")?.hasAttribute("data-loading")).toBe(
      false,
    );
    rerender(<ChatMessage from="assistant" text="ignored" isLoading />);
    expect(container.querySelector("[data-slot=chat-message]")?.hasAttribute("data-loading")).toBe(
      true,
    );
  });

  it("shows the caller's loading content, or the shimmer with the caller's word (STA-2998)", () => {
    const { rerender } = render(
      <ChatMessage from="assistant" isLoading loadingContent={<p>Reading the orders</p>}>
        hidden
      </ChatMessage>,
    );
    expect(screen.getByText("Reading the orders")).toBeTruthy();
    expect(screen.queryByText("hidden")).toBeNull();
    rerender(<ChatMessage from="assistant" isLoading loadingLabel="Checking stock…" />);
    expect(screen.getByText("Checking stock…")).toBeTruthy();
  });
});
