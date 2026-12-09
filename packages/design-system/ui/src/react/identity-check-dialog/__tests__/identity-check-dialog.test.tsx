/**
 * Stackra file contract:
 * Purpose: proves the web IdentityCheckDialog: a dialog named "Confirm it's you" with the caller's description; the passkey
 *          first, confirming and closing once it proves the person; the emailed code, then the step that asks for it
 *          with where it went, a new code and a confirm that waits for a full code; and cancel giving up.
 * Boundary: jsdom with real HeroUI and React Aria; English words from the catalogue.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3799 (IdentityCheckDialog).
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import { IdentityCheckDialog } from "#react/identity-check-dialog/identity-check-dialog";

describe("IdentityCheckDialog (web)", () => {
  it("asks first for the passkey and confirms once it proves the person", async () => {
    const onConfirmed = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <IdentityCheckDialog
        isOpen
        onOpenChange={onOpenChange}
        description="Refund SAR 420 to the card ending 4242."
        onPasskey={async () => true}
        onSendCode={() => undefined}
        onVerifyCode={() => true}
        onConfirmed={onConfirmed}
      />,
    );
    expect(screen.getByRole("dialog", { name: "Confirm it's you" })).toBeTruthy();
    expect(screen.getByText("Refund SAR 420 to the card ending 4242.")).toBeTruthy();
    const buttons = screen.getAllByRole("button").map((button) => button.textContent);
    expect(buttons.indexOf("Use your passkey")).toBeLessThan(buttons.indexOf("Email me a code"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Use your passkey" }));
    });
    expect(onConfirmed).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("sends a code, then asks for it and says where it went", async () => {
    const onConfirmed = vi.fn();
    render(
      <IdentityCheckDialog
        isOpen
        codeLength={4}
        codeDestination="s•••@example.com"
        onSendCode={async () => undefined}
        onVerifyCode={async (code) => code === "1234"}
        onConfirmed={onConfirmed}
      />,
    );
    expect(screen.queryByRole("button", { name: "Use your passkey" })).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Email me a code" }));
    });
    expect(screen.getByText("We sent a code to ⁨s•••@example.com⁩.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Confirm" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Send a new code" })).toBeTruthy();
    expect(onConfirmed).not.toHaveBeenCalled();
  });

  it("gives up from the cancel button", () => {
    const onCancel = vi.fn();
    render(<IdentityCheckDialog isOpen onPasskey={() => true} onCancel={onCancel} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledOnce();
  });
});
