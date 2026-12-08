/**
 * Stackra file contract:
 * Purpose: proves the web ContactSupportButton opens its dialog, refuses a blank message, sends the trimmed message,
 *          closes and names the conversation it opened, keeps the dialog open with the failure line when the send
 *          rejects, and names an already open conversation from its prop.
 * Boundary: jsdom with real HeroUI and React Aria; the English catalogue answers (no I18nProvider mounted).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3735.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { ContactSupportButton } from "#react/contact-support-button/contact-support-button";

/** Opens the dialog and types a message. */
function openAndType(message: string): void {
  fireEvent.click(screen.getByRole("button", { name: "Contact support" }));
  fireEvent.change(screen.getByRole("textbox", { name: /Your message/ }), {
    target: { value: message },
  });
}

describe("ContactSupportButton (web)", () => {
  it("refuses a blank message", () => {
    const onSend = vi.fn(() => Promise.resolve("conv_1"));
    render(<ContactSupportButton onSend={onSend} />);
    openAndType("   ");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(screen.getByText("Write a message first.")).toBeTruthy();
    expect(onSend).not.toHaveBeenCalled();
  });

  it("sends the trimmed message, closes and names the conversation", async () => {
    const onSend = vi.fn(() => Promise.resolve("conv_7"));
    render(<ContactSupportButton onSend={onSend} />);
    openAndType("  The enrolment is stuck  ");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Send" }));
    });
    expect(onSend).toHaveBeenCalledWith("The enrolment is stuck");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("status").textContent).toContain("Conversation conv_7 is open");
    expect(screen.getByRole("status").textContent).toContain("Message sent.");
  });

  it("keeps the dialog open with the failure line when the send rejects", async () => {
    const onSend = vi.fn(() => Promise.reject(new Error("server text")));
    render(<ContactSupportButton onSend={onSend} />);
    openAndType("Help");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Send" }));
    });
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        "Your message could not be sent. Try again.",
      ),
    );
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("names a conversation that is already open", () => {
    render(<ContactSupportButton conversationId="conv_42" onSend={() => Promise.resolve()} />);
    expect(screen.getByRole("status").textContent).toBe("Conversation conv_42 is open");
  });
});
