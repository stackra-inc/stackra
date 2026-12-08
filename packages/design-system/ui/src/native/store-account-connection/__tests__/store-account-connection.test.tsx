/**
 * Stackra file contract:
 * Purpose: proves the native StoreAccountConnection shows each state's badge tone and words, the actions each state
 *          allows with their handlers, the invite steps with the e-mail isolated left to right and a copy button for
 *          the raw value, the platform's steps, the covered apps once verified, and plays the success haptic only
 *          when the account turns verified.
 * Boundary: React Native does not run in vitest, so the parts are replaced by recording stand-ins that render plain
 *           DOM, and the haptics player is spied on.
 * Runtime: node
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); ADR 0060 (right-to-left); STA-3666.
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

import { StoreAccountConnection } from "#native/store-account-connection/store-account-connection";

const state = vi.hoisted(() => ({
  buttons: [] as Record<string, unknown>[],
  badge: {} as Record<string, unknown>,
  copies: [] as Record<string, unknown>[],
  icons: [] as Record<string, unknown>[],
  played: [] as string[],
  announced: [] as string[],
}));

const passThrough = vi.hoisted(() => async () => {
  const { createElement } = await import("react");
  return ({ children }: { children?: ReactNode }) => createElement("div", null, children);
});

vi.mock("react-native", async () => ({
  View: await passThrough(),
  Platform: { OS: "ios" },
  AccessibilityInfo: {
    announceForAccessibility: (text: string) => state.announced.push(text),
  },
}));
vi.mock("#native/card/card", async () => ({ Card: await passThrough() }));
vi.mock("#native/text/text", async () => ({ Text: await passThrough() }));
vi.mock("#native/code/code", async () => ({ Code: await passThrough() }));
vi.mock("#native/status-badge/status-badge", async () => {
  const { createElement } = await import("react");
  return {
    StatusBadge: (props: Record<string, unknown>) => {
      state.badge = props;
      return createElement("span", null, props["children"] as ReactNode);
    },
  };
});
vi.mock("#native/button/button", async () => {
  const { createElement } = await import("react");
  return {
    Button: (props: Record<string, unknown>) => {
      state.buttons.push(props);
      return createElement("button", { type: "button" }, props["children"] as ReactNode);
    },
  };
});
vi.mock("#native/copy-button/copy-button", () => ({
  CopyButton: (props: Record<string, unknown>) => {
    state.copies.push(props);
    return null;
  },
}));
vi.mock("#native/icon/icon", () => ({
  Icon: (props: Record<string, unknown>) => {
    state.icons.push(props);
    return null;
  },
}));
vi.mock("#native/haptics/haptics", () => ({
  haptics: { play: (kind: string) => state.played.push(kind) },
}));

const EMAIL = "publishing@acme.example";

/** `id` between left-to-right isolate marks, as the app lists show it. */
const iso = (id: string) => `\u2066${id}\u2069`;

/** The button labels of the last render. */
const labels = () => state.buttons.map((props) => props["children"]);

describe("StoreAccountConnection (native)", () => {
  beforeEach(() => {
    state.buttons = [];
    state.copies = [];
    state.icons = [];
    state.played = [];
    state.announced = [];
  });

  it("offers to start while not connected", () => {
    const onStart = vi.fn();
    render(<StoreAccountConnection store="app_store" status="not_connected" onStart={onStart} />);
    expect(screen.getByText("Apple App Store")).toBeTruthy();
    expect(state.badge).toMatchObject({ tone: "default", children: "Not connected" });
    expect(state.buttons).toHaveLength(1);
    expect(state.buttons[0]).toMatchObject({
      variant: "primary",
      onPress: onStart,
      children: "Start",
    });
  });

  it("lists the steps with the e-mail isolated and its raw value to copy", () => {
    const onCheck = vi.fn();
    render(
      <StoreAccountConnection
        store="app_store"
        status="invited"
        nextStep="asc_accept_invite"
        steps={[
          { step: "asc_add_app_manager", actor: "member", copy: EMAIL, isDone: true },
          { step: "asc_accept_invite", actor: "platform", isDone: false },
        ]}
        missingApps={["com.acme.field"]}
        onCheck={onCheck}
      />,
    );
    expect(state.badge).toMatchObject({ tone: "warning", children: "Invited" });
    expect(screen.getByText(`⁦${EMAIL}⁩`)).toBeTruthy();
    expect(state.copies[0]).toMatchObject({ value: EMAIL, label: "Copy e-mail address" });
    expect(state.icons[0]).toMatchObject({ name: "check", label: "Done" });
    expect(screen.getByText("We do this step")).toBeTruthy();
    expect(screen.getByText(`Not reachable yet: ${iso("com.acme.field")}`)).toBeTruthy();
    expect(screen.getByText("We're on it. We'll let you know when it's done.")).toBeTruthy();
    // Disconnect has no handler, so it is not drawn; Check steps back while the platform has the turn.
    expect(labels()).toEqual(["Check connection"]);
    expect(state.buttons[0]).toMatchObject({ variant: "secondary", onPress: onCheck });
  });

  it("shows the covered apps, announces the change and plays success once on turning verified", () => {
    const { rerender } = render(<StoreAccountConnection store="google_play" status="invited" />);
    rerender(
      <StoreAccountConnection
        store="google_play"
        status="verified"
        apps={["com.acme.field"]}
        addedAt="8 Dec 2026"
      />,
    );
    expect(state.badge).toMatchObject({ tone: "success", children: "Verified" });
    expect(screen.getByText("Apps: \u2066com.acme.field\u2069")).toBeTruthy();
    expect(state.announced).toEqual(["Verified"]);
    expect(screen.getByText("Added on 8 Dec 2026")).toBeTruthy();
    rerender(<StoreAccountConnection store="google_play" status="verified" />);
    expect(state.played).toEqual(["success"]);
  });

  it("offers to connect again once revoked", () => {
    render(
      <StoreAccountConnection store="google_play" status="revoked" onStart={() => undefined} />,
    );
    expect(state.badge).toMatchObject({ tone: "danger", children: "Revoked" });
    expect(labels()).toEqual(["Connect again"]);
  });
});
