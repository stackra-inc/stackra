/**
 * Stackra file contract:
 * Purpose: proves the web StatusBar is a footer landmark named "Status" (or by `label`) holding one toolbar with a
 *          start and an end group; that an item is words and a button opens what it reports, by press or by link; that
 *          a tone is said in words and drawn in the theme's roles, never colour alone; that an item is a polite live
 *          region only when it asks; that the arrow keys move between the buttons, mirrored in right-to-left; and that
 *          the bar's words come from the Arabic catalogue.
 * Boundary: jsdom with real HeroUI and React Aria; the theme CSS is not loaded, so roles, names, text, classes and
 *           inline styles are read, not looks. The Arabic words come from a stand-in translator over the shipped
 *           `ar/ui.json`, so they reach `useUiText` exactly as under a mounted I18nProvider holding the `ui` namespace.
 * Runtime: browser
 * Governing contract: STA-3811 (G4, the status bar); STA-3748 (the feedback family); ADR 0022 (test placement); WCAG
 *          2.2 SC 1.3.1, 1.4.1, 2.1.1 and 4.1.3.
 */
// @vitest-environment jsdom
import type { formatMessage } from "@stackra/i18n";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { I18nProvider } from "react-aria-components";

import arabic from "../../../../assets/lang/ar/ui.json";
import { StatusBar } from "#react/status-bar/status-bar";

/** Whether the stand-in translator answers from the Arabic catalogue on the next render. */
const provider = vi.hoisted(() => ({ isArabic: false }));

vi.mock("@stackra/i18n/react", async () => {
  // The real ICU engine, so the stand-in formats exactly as a mounted provider would.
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

/**
 * A button's name: the tone's word, then the item's own words. jsdom trims the space the tone's spoken prefix ends with
 * and has no layout to put it back, so it reads "Error:Sync failing" where a browser reads "Error: Sync failing"; the
 * order is what is proved.
 */
const spoken =
  (tone: string, words: string) =>
  (name: string): boolean =>
    name === `${tone} ${words}` || name === `${tone}${words}`;

/** The status bar item that holds `words`. */
const itemOf = (words: string): HTMLElement => {
  const item = screen.getByText(words).closest<HTMLElement>('[data-slot="status-bar-item"]');
  if (item === null) throw new Error(`no item holds "${words}"`);
  return item;
};

/** The part of `item` in `slot`. */
const partOf = (item: HTMLElement, slot: string) =>
  item.querySelector<HTMLElement>(`[data-slot="status-bar-${slot}"]`);

/** A bar whose live item reports how many runs are going. */
const runsBar = (running: string) => (
  <StatusBar
    startContent={<StatusBar.Item>Main</StatusBar.Item>}
    endContent={
      <StatusBar.Item tone="loading" isLive>
        {running}
      </StatusBar.Item>
    }
  />
);

describe("StatusBar (web)", () => {
  afterEach(() => {
    provider.isArabic = false;
  });

  it("is a footer landmark named Status, holding one toolbar with a start and an end group", () => {
    render(
      <StatusBar
        startContent={<StatusBar.Item>Main</StatusBar.Item>}
        endContent={<StatusBar.Item>Ln 4, Col 2</StatusBar.Item>}
      />,
    );
    const bar = screen.getByRole("contentinfo", { name: "Status" });
    expect(bar.tagName).toBe("FOOTER");
    expect(within(bar).getByRole("toolbar", { name: "Status" })).toBeTruthy();
    expect(bar.querySelector('[data-slot="status-bar-start"]')?.textContent).toBe("Main");
    expect(bar.querySelector('[data-slot="status-bar-end"]')?.textContent).toBe("Ln 4, Col 2");
  });

  it("keeps to one 26 px row whose words truncate, and passes the footer's attributes through", () => {
    render(
      <StatusBar
        label="Workspace status"
        id="workspace-status"
        className="border-t-2"
        startContent={<StatusBar.Item>A branch name too long for a narrow window</StatusBar.Item>}
      />,
    );
    const bar = screen.getByRole("contentinfo", { name: "Workspace status" });
    expect(bar.id).toBe("workspace-status");
    expect(bar.className).toContain("h-6.5");
    expect(bar.className).toContain("border-t-2");
    expect(screen.getByRole("toolbar").className).toContain("whitespace-nowrap");
    const words = screen.getByText("A branch name too long for a narrow window");
    expect(words.className).toContain("truncate");
    // Left-to-right words keep their order in a right-to-left bar.
    expect(words.getAttribute("dir")).toBe("auto");
  });

  it("draws an item as words and a button that opens what it reports, by press or by link", () => {
    const onPress = vi.fn();
    render(
      <StatusBar
        startContent={<StatusBar.Item>Main</StatusBar.Item>}
        endContent={
          <>
            <StatusBar.Button onPress={onPress}>3 problems</StatusBar.Button>
            <StatusBar.Button href="/spend">14.50 of 50.00 this month</StatusBar.Button>
          </>
        }
      />,
    );
    expect(itemOf("Main").querySelector("button, a, [tabindex]")).toBeNull();
    expect(screen.queryByRole("button", { name: "Main" })).toBeNull();
    act(() => screen.getByRole("button", { name: "3 problems" }).click());
    expect(onPress).toHaveBeenCalledOnce();
    expect(
      screen.getByRole("link", { name: "14.50 of 50.00 this month" }).getAttribute("href"),
    ).toBe("/spend");
  });

  it("names an icon-only button by its label, with the tone's word before it", () => {
    render(
      <StatusBar
        endContent={
          <>
            <StatusBar.Button icon={<svg />} label="Help" />
            <StatusBar.Button icon={<svg />} tone="warning" label="Offline" />
          </>
        }
      />,
    );
    expect(screen.getByRole("button", { name: "Help" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Warning: Offline" })).toBeTruthy();
  });

  it("says a state's tone in words before the item's own, and nothing for plain words", () => {
    render(
      <StatusBar
        startContent={
          <>
            <StatusBar.Button tone="danger">Sync failing</StatusBar.Button>
            <StatusBar.Button tone="success" icon="refresh-cw">
              Up to date
            </StatusBar.Button>
            <StatusBar.Item>Main</StatusBar.Item>
          </>
        }
        endContent={<StatusBar.Item tone="warning">Offline</StatusBar.Item>}
      />,
    );
    expect(screen.getByRole("button", { name: spoken("Error:", "Sync failing") })).toBeTruthy();
    expect(screen.getByRole("button", { name: spoken("Success:", "Up to date") })).toBeTruthy();
    expect(itemOf("Offline").textContent).toBe("Warning: Offline");
    expect(itemOf("Main").textContent).toBe("Main");
  });

  it("draws a tone in the theme's roles, with a shape or dot that never leaves it to colour", () => {
    render(
      <StatusBar
        startContent={
          <>
            <StatusBar.Item tone="danger">Sync failing</StatusBar.Item>
            <StatusBar.Item tone="ai" icon={<svg />}>
              2 suggestions
            </StatusBar.Item>
            <StatusBar.Item>Main</StatusBar.Item>
          </>
        }
        endContent={
          <StatusBar.Item tone="success" hasDot>
            Live
          </StatusBar.Item>
        }
      />,
    );
    const failing = itemOf("Sync failing");
    expect(failing.dataset.tone).toBe("danger");
    expect(partOf(failing, "content")?.style.color).toBe("var(--feedback-danger-text)");
    expect(partOf(failing, "content")?.className).toContain("font-medium");
    // No icon and no dot: the tone's own shape, hidden from assistive technology like every mark.
    const shape = partOf(failing, "icon");
    expect(shape?.getAttribute("aria-hidden")).toBe("true");
    expect(shape?.style.color).toBe("var(--feedback-danger)");
    expect(shape?.querySelector("svg")).toBeTruthy();
    expect(partOf(itemOf("2 suggestions"), "icon")?.style.color).toBe("var(--feedback-ai)");
    const dot = partOf(itemOf("Live"), "dot");
    expect(dot?.getAttribute("aria-hidden")).toBe("true");
    expect(dot?.style.backgroundColor).toBe("var(--success)");
    expect(partOf(itemOf("Live"), "icon")).toBeNull();
    const plain = itemOf("Main");
    expect(partOf(plain, "content")?.getAttribute("style")).toBeNull();
    expect(partOf(plain, "icon")).toBeNull();
  });

  it("reads a live item's changes politely, and leaves a quiet item silent", () => {
    const { rerender } = render(runsBar("2 of 3 running"));
    const live = screen.getByRole("status");
    expect(live.getAttribute("aria-live")).toBe("polite");
    expect(live.textContent).toBe("Loading: 2 of 3 running");
    rerender(runsBar("3 of 3 running"));
    expect(screen.getByRole("status")).toBe(live);
    expect(live.textContent).toBe("Loading: 3 of 3 running");
    expect(itemOf("Main").hasAttribute("role")).toBe(false);
    expect(itemOf("Main").hasAttribute("aria-live")).toBe(false);
  });

  it("wraps a live button in the live region, since a role inside a button is not exposed", () => {
    render(
      <StatusBar
        endContent={
          <StatusBar.Button tone="loading" isLive onPress={vi.fn()}>
            2 of 3 running
          </StatusBar.Button>
        }
      />,
    );
    const live = screen.getByRole("status");
    expect(live.getAttribute("aria-live")).toBe("polite");
    expect(
      within(live).getByRole("button", { name: spoken("Loading:", "2 of 3 running") }),
    ).toBeTruthy();
  });

  it("moves between its buttons with the arrow keys, past plain words", () => {
    render(
      <StatusBar
        startContent={
          <>
            <StatusBar.Button onPress={vi.fn()}>Workspace</StatusBar.Button>
            <StatusBar.Item>Main</StatusBar.Item>
          </>
        }
        endContent={<StatusBar.Button onPress={vi.fn()}>3 problems</StatusBar.Button>}
      />,
    );
    const workspace = screen.getByRole("button", { name: "Workspace" });
    const problems = screen.getByRole("button", { name: "3 problems" });
    act(() => workspace.focus());
    fireEvent.keyDown(workspace, { key: "ArrowRight" });
    expect(document.activeElement).toBe(problems);
    fireEvent.keyDown(problems, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(workspace);
  });

  it("says its words from the Arabic catalogue and mirrors the arrow keys in right-to-left", () => {
    provider.isArabic = true;
    render(
      <I18nProvider locale="ar">
        <StatusBar
          startContent={
            <>
              <StatusBar.Button onPress={vi.fn()}>مساحة العمل</StatusBar.Button>
              <StatusBar.Button tone="danger" onPress={vi.fn()}>
                فشلت المزامنة
              </StatusBar.Button>
            </>
          }
        />
      </I18nProvider>,
    );
    expect(screen.getByRole("contentinfo", { name: arabic.status_bar.label })).toBeTruthy();
    const word = arabic.status_bar.tone.replace("{tone}", arabic.feedback.danger);
    const failing = screen.getByRole("button", { name: spoken(word, "فشلت المزامنة") });
    const workspace = screen.getByRole("button", { name: "مساحة العمل" });
    act(() => workspace.focus());
    fireEvent.keyDown(workspace, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(failing);
  });
});
