/**
 * Stackra file contract:
 * Purpose: proves the native IdentityCheckDialog: the passkey first, confirming once it proves the person; a failed passkey
 *          said on screen and told to VoiceOver and TalkBack; and the code step with its field after the code is sent.
 * Boundary: React Native does not render in vitest, so the Modal, Button, OtpInput and Text are DOM stand-ins.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3799 (IdentityCheckDialog).
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

import { IdentityCheckDialog } from "#native/identity-check-dialog/identity-check-dialog";

const state = vi.hoisted(() => ({
  announced: [] as string[],
  fields: [] as Record<string, unknown>[],
}));

vi.mock("react-native", async () => {
  const { createElement } = await import("react");
  return {
    View: (props: Record<string, unknown>) =>
      createElement("div", null, props["children"] as ReactNode),
    AccessibilityInfo: {
      announceForAccessibility: (message: string) => {
        state.announced.push(message);
      },
    },
  };
});
vi.mock("#native/modal/modal", async () => {
  const { createElement } = await import("react");
  const part = (props: Record<string, unknown>) =>
    createElement("div", null, props["children"] as ReactNode);
  return {
    Modal: Object.assign(
      (props: Record<string, unknown>) =>
        props["isOpen"] === true
          ? createElement("div", { role: "dialog" }, props["children"] as ReactNode)
          : null,
      { Header: part, Title: part, Footer: part },
    ),
  };
});
vi.mock("#native/button/button", async () => {
  const { createElement } = await import("react");
  return {
    Button: (props: Record<string, unknown>) =>
      createElement(
        "button",
        { type: "button", onClick: props["onPress"] as () => void },
        props["children"] as ReactNode,
      ),
  };
});
vi.mock("#native/otp-input/otp-input", () => ({
  OtpInput: (props: Record<string, unknown>) => {
    state.fields.push(props);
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

describe("IdentityCheckDialog (native)", () => {
  beforeEach(() => {
    state.announced = [];
    state.fields = [];
  });

  it("confirms once the passkey proves the person", async () => {
    const onConfirmed = vi.fn();
    render(<IdentityCheckDialog isOpen onPasskey={async () => true} onConfirmed={onConfirmed} />);
    expect(screen.getByText("Confirm it's you")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByText("Use your passkey"));
    });
    expect(onConfirmed).toHaveBeenCalledOnce();
  });

  it("says a failed passkey on screen and to the screen reader", async () => {
    render(<IdentityCheckDialog isOpen onPasskey={async () => false} />);
    await act(async () => {
      fireEvent.click(screen.getByText("Use your passkey"));
    });
    const words = "Your passkey didn't confirm it. Try again, or use a code.";
    expect(screen.getByText(words)).toBeTruthy();
    expect(state.announced).toEqual([words]);
  });

  it("asks for the code once it is sent, in a field of the code's length", async () => {
    render(
      <IdentityCheckDialog
        isOpen
        codeLength={8}
        onSendCode={async () => undefined}
        onVerifyCode={() => true}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByText("Email me a code"));
    });
    expect(screen.getByText("We sent you a code.")).toBeTruthy();
    expect(state.fields.at(-1)).toMatchObject({ length: 8, label: "Code", value: "" });
  });
});
