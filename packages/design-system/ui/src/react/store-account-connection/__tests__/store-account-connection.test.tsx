/**
 * Stackra file contract:
 * Purpose: proves the web StoreAccountConnection shows each state with the catalogue's words (store name, badge,
 *          next step), offers the actions each state allows and calls their handlers, lists the steps while invited
 *          with the e-mail to copy, the platform's steps and the done marks, shows the missing and claimed apps, the
 *          covered apps and who added it once verified, puts the badge in a live region, refuses presses while
 *          loading, and reads Arabic from the provider's catalogue.
 * Boundary: jsdom with real HeroUI; the theme CSS is not loaded, so classes are checked, not looks.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); ADR 0060 (right-to-left); STA-3666.
 */
// @vitest-environment jsdom
import type { formatMessage } from "@stackra/i18n";
import { act, render, screen, within } from "@testing-library/react";
import { I18nProvider } from "react-aria-components";

import arabic from "../../../../assets/lang/ar/ui.json";
import type { StoreAccountStep } from "#contracts/types/store-account-step.type";
import { StoreAccountConnection } from "#react/store-account-connection/store-account-connection";

const press = (element: HTMLElement) => act(() => element.click());

/** Which catalogue the stand-in translator answers from on the next render. */
const provider = vi.hoisted(() => ({ isArabic: false }));

vi.mock("@stackra/i18n/react", async () => {
  // The real ICU engine, so the stand-in formats exactly as a mounted provider holding the `ui` namespace would.
  const i18n = await vi.importActual<{ formatMessage: typeof formatMessage }>("@stackra/i18n");
  const messages = { ui: arabic };
  return {
    useTranslation: () => {
      // No provider: useUiText falls back to the package's English catalogue.
      if (!provider.isArabic) throw new Error("no I18nProvider");
      return {
        t: (key: string, values?: Readonly<Record<string, unknown>>) =>
          i18n.formatMessage(messages, key as never, values, "ar"),
      };
    },
  };
});

const EMAIL = "publisher@acme-publish.iam.gserviceaccount.com";

/** `id` between left-to-right isolate marks, as the app lists show it. */
const iso = (id: string) => `\u2066${id}\u2069`;

const PLAY_STEPS: readonly StoreAccountStep[] = [
  { step: "play_open_users", actor: "member", isDone: true },
  { step: "play_invite_email", actor: "member", copy: EMAIL, isDone: true },
  { step: "play_grant_apps", actor: "member", isDone: false },
  { step: "play_send_invite", actor: "member", isDone: true },
  { step: "check_connection", actor: "member", isDone: false },
];

describe("StoreAccountConnection (web)", () => {
  it("offers to start while not connected", () => {
    const onStart = vi.fn();
    render(<StoreAccountConnection store="google_play" status="not_connected" onStart={onStart} />);
    expect(screen.getByText("Google Play")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("Not connected");
    expect(screen.getAllByRole("button")).toHaveLength(1);
    press(screen.getByRole("button", { name: "Start" }));
    expect(onStart).toHaveBeenCalledOnce();
  });

  it("lists the invite steps with the e-mail to copy and what is still missing", () => {
    const onCheck = vi.fn();
    const onMarkSent = vi.fn();
    const onDisconnect = vi.fn();
    render(
      <StoreAccountConnection
        store="google_play"
        status="invited"
        steps={PLAY_STEPS}
        nextStep="play_grant_apps"
        missingApps={["com.acme.shop"]}
        claimedApps={["com.other.app"]}
        onCheck={onCheck}
        onMarkSent={onMarkSent}
        onDisconnect={onDisconnect}
      />,
    );
    // The first live region is the badge; each copy button keeps its own.
    expect(screen.getAllByRole("status")[0]?.textContent).toContain("Invited");
    const list = screen.getByRole("list");
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(5);
    expect(items[2]?.getAttribute("aria-current")).toBe("step");
    const [first, second] = items as [HTMLElement, HTMLElement];
    expect(within(second).getByText(EMAIL)).toBeTruthy();
    expect(within(second).getByRole("button", { name: "Copy e-mail address" })).toBeTruthy();
    expect(within(first).getByLabelText("Done")).toBeTruthy();
    expect(screen.getByText(`Not reachable yet: ${iso("com.acme.shop")}`)).toBeTruthy();
    expect(
      screen.getByText(
        `Connected by another workspace here, so not used: ${iso("com.other.app")}. Contact support if they are yours.`,
      ),
    ).toBeTruthy();
    press(screen.getByRole("button", { name: "I've sent the invite" }));
    press(screen.getByRole("button", { name: "Check connection" }));
    press(screen.getByRole("button", { name: "Disconnect" }));
    expect(onMarkSent).toHaveBeenCalledOnce();
    expect(onCheck).toHaveBeenCalledOnce();
    expect(onDisconnect).toHaveBeenCalledOnce();
  });

  it("marks the platform's App Store steps and makes Check secondary while it is their turn", () => {
    render(
      <StoreAccountConnection
        store="app_store"
        status="invited"
        onCheck={() => undefined}
        nextStep="asc_accept_invite"
        steps={[
          { step: "asc_accept_invite", actor: "platform", isDone: false },
          { step: "asc_create_key", actor: "platform", isDone: false },
        ]}
      />,
    );
    expect(screen.getByText("Apple App Store")).toBeTruthy();
    expect(screen.getAllByText("We do this step")).toHaveLength(2);
    expect(screen.getAllByText("We accept the invite.")).toHaveLength(2); // the next step and the list
    expect(screen.queryByRole("button", { name: "I've sent the invite" })).toBeNull();
    expect(screen.getByText("Waiting for us. We will let you know when it is done.")).toBeTruthy();
    const check = screen.getByRole("button", { name: "Check connection" });
    expect(check.classList.contains("button--secondary")).toBe(true);
  });

  it("draws no button whose handler is missing", () => {
    render(<StoreAccountConnection store="google_play" status="verified" />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("shows the covered apps and who added it once verified", () => {
    render(
      <StoreAccountConnection
        store="app_store"
        status="verified"
        apps={["com.acme.field", "com.acme.shop"]}
        addedAt="8 Dec 2026"
        addedBy="Sara"
        steps={PLAY_STEPS}
        onCheck={() => undefined}
        onDisconnect={() => undefined}
      />,
    );
    expect(screen.getByRole("status").textContent).toContain("Verified");
    expect(screen.getByText("Your builds publish under this account.")).toBeTruthy();
    expect(
      screen.getByText(`Apps: ${iso("com.acme.field")}, ${iso("com.acme.shop")}`),
    ).toBeTruthy();
    expect(screen.getByText("Added on 8 Dec 2026 by Sara")).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByRole("button", { name: "Check connection" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Disconnect" })).toBeTruthy();
  });

  it("offers to connect again once revoked, and refuses presses while loading", () => {
    const onStart = vi.fn();
    render(
      <StoreAccountConnection store="google_play" status="revoked" isLoading onStart={onStart} />,
    );
    expect(screen.getByRole("status").textContent).toContain("Revoked");
    press(screen.getByRole("button"));
    expect(onStart).not.toHaveBeenCalled();
  });

  it("reads Arabic from the provider's catalogue and keeps the e-mail left to right", () => {
    provider.isArabic = true;
    try {
      render(
        <I18nProvider locale="ar">
          <StoreAccountConnection
            store="google_play"
            status="invited"
            steps={PLAY_STEPS}
            nextStep="play_grant_apps"
            onCheck={() => undefined}
          />
        </I18nProvider>,
      );
      expect(screen.getAllByRole("status")[0]?.textContent).toContain("تمت الدعوة");
      expect(screen.getByRole("button", { name: "تحقّق من الاتصال" })).toBeTruthy();
      expect(screen.getByText(EMAIL).closest("[dir]")?.getAttribute("dir")).toBe("ltr");
    } finally {
      provider.isArabic = false;
    }
  });
});
