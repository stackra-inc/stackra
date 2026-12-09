/**
 * Stackra file contract:
 * Purpose: proves the web Button's main action (`isMainAction`, ADR 0520): it draws the core; its key sits in an inset
 *          keycap at the inline end and joins its accessible name, and there is none without a key, in hidden hint
 *          mode or on an ordinary core button; the keycap sinks while pressed (an inner shadow, and 1 px of travel only
 *          at full motion); while it runs (`isLoading`, the promise its press returned, or its key) the route travels
 *          in place of the spinner and a second press is refused; a resolved promise ends the route whole in a check
 *          said as "Done" for the hold, and a rejection or `isLoading` turning false ends it without one; reduced
 *          motion holds still progress; in Arabic the keycap stays at the inline end with its keys left to right and
 *          the route runs from the inline start; and the types refuse it on any variant but the core.
 * Boundary: jsdom with real HeroUI, React Aria and @stackra/shortcuts; the motion level is a stand-in a test turns.
 *           The theme CSS is not loaded, so classes are checked, not looks.
 * Runtime: browser
 * Governing contract: ADR 0520 (one main action); ADR 0508; ADR 0022 (test placement); STA-3811.
 */
// @vitest-environment jsdom
import { DEFAULT_SHORTCUT_SETTINGS } from "@stackra/shortcuts";
import { ShortcutProvider } from "@stackra/shortcuts/react";
import { act, render, screen } from "@testing-library/react";
import { I18nProvider } from "react-aria-components";

import { Button } from "#react/button/button";

/** The motion level the stand-in answers. */
const motion = vi.hoisted(() => ({ level: "full" }));

vi.mock("#react/design-system-provider/use-motion", () => ({ useMotion: () => motion.level }));

/** A press's work, settled by the test. */
function deferred(): {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
  readonly reject: () => void;
} {
  let done: (() => void) | undefined;
  let fail: (() => void) | undefined;
  const promise = new Promise<void>((resolve, reject) => {
    done = resolve;
    fail = () => reject(new Error("refused"));
  });
  return { promise, resolve: () => done?.(), reject: () => fail?.() };
}

const press = (element: HTMLElement) => act(() => element.click());

/** A key typed on a hardware keyboard, which also tells the shortcut provider a keyboard is there. */
const type = (code: string, key: string) =>
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { code, key, bubbles: true }));
  });

/** Lets the settled work reach the button, without moving the clock past the hold. */
const settle = (finish: () => void) =>
  act(async () => {
    finish();
    await vi.advanceTimersByTimeAsync(0);
  });

const keycapOf = (button: HTMLElement) =>
  button.querySelector<HTMLElement>("[data-slot='shortcut-hint']");
const routeOf = (button: HTMLElement) =>
  button.querySelector<HTMLElement>("[data-slot='main-action-route']");
const lineOf = (button: HTMLElement) =>
  button.querySelector<HTMLElement>("[data-slot='main-action-route-line']");
const checkOf = (button: HTMLElement) => button.querySelector("svg.lucide-check");
const statusText = () => screen.getByRole("status").textContent;

describe("Button (web): the main action", () => {
  beforeEach(() => {
    motion.level = "full";
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("draws the core with its key in an inset keycap at the inline end, said in its name", () => {
    render(
      <Button isMainAction shortcut="a" onPress={vi.fn()}>
        Approve
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Approve A" });
    expect(button.classList.contains("button--core")).toBe(true);
    expect(button.classList.contains("group/main-action")).toBe(true);
    expect(button.getAttribute("aria-keyshortcuts")).toBe("A");
    const keycap = keycapOf(button);
    expect(keycap?.textContent).toBe("A");
    // Spoken, not decorative: the key is part of the name a screen reader and voice control use.
    expect(keycap?.hasAttribute("aria-hidden")).toBe(false);
    expect(keycap?.className).toContain("bg-current/10");
    expect(button.lastElementChild).toBe(keycap);
  });

  it("is the flat core button without a key, and leaves an ordinary core button its plain hint", () => {
    render(
      <Button isMainAction onPress={vi.fn()}>
        Publish
      </Button>,
    );
    const publish = screen.getByRole("button", { name: "Publish" });
    expect(publish.classList.contains("button--core")).toBe(true);
    expect(keycapOf(publish)).toBeNull();
    render(
      <Button variant="core" shortcut="s" onPress={vi.fn()}>
        Save
      </Button>,
    );
    const hint = keycapOf(screen.getByRole("button", { name: "Save" }));
    expect(hint?.getAttribute("aria-hidden")).toBe("true");
    expect(hint?.className).not.toContain("bg-current/10");
  });

  it("shows the keycap once a keyboard is seen, and none in hidden hint mode", () => {
    const { unmount } = render(
      <ShortcutProvider>
        <Button isMainAction shortcut="a" onPress={vi.fn()}>
          Approve
        </Button>
      </ShortcutProvider>,
    );
    type("ShiftLeft", "Shift");
    expect(keycapOf(screen.getByRole("button", { name: "Approve A" }))?.textContent).toBe("A");
    unmount();
    render(
      <ShortcutProvider settings={{ ...DEFAULT_SHORTCUT_SETTINGS, hintMode: "hidden" }}>
        <Button isMainAction shortcut="a" onPress={vi.fn()}>
          Approve
        </Button>
      </ShortcutProvider>,
    );
    type("ShiftLeft", "Shift");
    const button = screen.getByRole("button", { name: "Approve" });
    expect(keycapOf(button)).toBeNull();
    expect(button.getAttribute("aria-keyshortcuts")).toBe("A");
  });

  it("sinks the keycap while the button is pressed: an inner shadow and 1 px of travel", () => {
    render(
      <Button isMainAction shortcut="a" onPress={vi.fn()}>
        Approve
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Approve A" });
    const keycap = keycapOf(button);
    expect(keycap?.className).toContain(
      "group-data-[pressed=true]/main-action:shadow-(--pressed-shadow)",
    );
    expect(keycap?.className).toContain("group-data-[pressed=true]/main-action:translate-y-px");
    act(() => {
      button.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" }),
      );
    });
    // React Aria marks the press on the button: the group whose state the keycap reads.
    expect(button.getAttribute("data-pressed")).toBe("true");
  });

  it("runs the route while loading, in place of the spinner and at full colour, and ends it with no check", () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <Button isMainAction isLoading>
        Approve
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Approve" });
    expect(button.hasAttribute("data-pending")).toBe(true);
    expect(button.className).toContain("data-[pending=true]:opacity-100");
    expect(button.querySelector("[data-slot='spinner']")).toBeNull();
    expect(routeOf(button)?.getAttribute("aria-hidden")).toBe("true");
    expect(lineOf(button)?.style.inlineSize).toBe("8%");
    act(() => vi.advanceTimersByTime(250 * 10));
    const travelled = Number.parseFloat(lineOf(button)?.style.inlineSize ?? "0");
    expect(travelled).toBeGreaterThan(8);
    expect(travelled).toBeLessThan(90);
    // Loading turning false says nothing of how the work went: the route ends without a check.
    rerender(<Button isMainAction>Approve</Button>);
    expect(routeOf(button)).toBeNull();
    expect(checkOf(button)).toBeNull();
    expect(statusText()).toBe("");
  });

  it("runs while the promise its press returned runs, then ends whole in a check said as Done", async () => {
    vi.useFakeTimers();
    const work = deferred();
    const onPress = vi.fn(() => work.promise);
    render(
      <Button isMainAction shortcut="a" onPress={onPress}>
        Approve
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Approve A" });
    press(button);
    expect(button.hasAttribute("data-pending")).toBe(true);
    expect(routeOf(button)).not.toBeNull();
    press(button);
    expect(onPress).toHaveBeenCalledOnce();
    await settle(work.resolve);
    expect(button.hasAttribute("data-pending")).toBe(false);
    expect(checkOf(button)).not.toBeNull();
    expect(routeOf(button)?.hasAttribute("data-done")).toBe(true);
    expect(lineOf(button)?.style.inlineSize).toBe("100%");
    expect(statusText()).toBe("Done");
    // The check holds for the theme's hold cue, then the button is at rest again.
    act(() => vi.advanceTimersByTime(1500));
    expect(checkOf(button)).toBeNull();
    expect(routeOf(button)).toBeNull();
    expect(statusText()).toBe("");
  });

  it("ends the route without a check when the promise is refused", async () => {
    vi.useFakeTimers();
    const work = deferred();
    render(
      <Button isMainAction onPress={() => work.promise}>
        Approve
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Approve" });
    press(button);
    expect(routeOf(button)).not.toBeNull();
    await settle(work.reject);
    expect(button.hasAttribute("data-pending")).toBe(false);
    expect(routeOf(button)).toBeNull();
    expect(checkOf(button)).toBeNull();
    expect(statusText()).toBe("");
  });

  it("runs the same route from its key, and refuses the key while it runs", () => {
    const work = deferred();
    const onPress = vi.fn(() => work.promise);
    render(
      <ShortcutProvider>
        <Button isMainAction shortcut="a" onPress={onPress}>
          Approve
        </Button>
      </ShortcutProvider>,
    );
    type("KeyA", "a");
    expect(onPress).toHaveBeenCalledOnce();
    const button = screen.getByRole("button", { name: /^Approve/ });
    expect(button.hasAttribute("data-pending")).toBe(true);
    expect(routeOf(button)).not.toBeNull();
    type("KeyA", "a");
    expect(onPress).toHaveBeenCalledOnce();
  });

  it.each(["reduced", "none"])(
    "holds still progress, and no travel, when motion is %s",
    (level) => {
      vi.useFakeTimers();
      motion.level = level;
      render(
        <Button isMainAction isLoading shortcut="a" onPress={vi.fn()}>
          Approve
        </Button>,
      );
      const button = screen.getByRole("button", { name: "Approve A" });
      expect(lineOf(button)?.style.inlineSize).toBe("90%");
      act(() => vi.advanceTimersByTime(250 * 4));
      expect(lineOf(button)?.style.inlineSize).toBe("90%");
      expect(lineOf(button)?.className).not.toContain("transition");
      // The press still shows, without moving.
      expect(keycapOf(button)?.className).toContain(
        "group-data-[pressed=true]/main-action:shadow-(--pressed-shadow)",
      );
      expect(keycapOf(button)?.className).not.toContain("translate-y-px");
    },
  );

  it("keeps the keycap at the inline end in Arabic, its keys left to right, and the route from the start", () => {
    render(
      <I18nProvider locale="ar">
        <div dir="rtl" lang="ar">
          <Button isMainAction isLoading shortcut="mod+enter" onPress={vi.fn()}>
            اعتمد
          </Button>
        </div>
      </I18nProvider>,
    );
    const button = screen.getByRole("button", { name: "اعتمد Control Enter" });
    const keycap = keycapOf(button);
    expect(keycap?.getAttribute("dir")).toBe("ltr");
    expect(keycap?.textContent).toBe("Ctrl+Enter");
    // The words, then the keycap: the inline end, the left in Arabic. The route is out of the flow.
    expect(
      [...button.childNodes].map((node) =>
        node instanceof HTMLElement ? node.dataset["slot"] : node.textContent,
      ),
    ).toEqual(["اعتمد", " ", "shortcut-hint", "main-action-route"]);
    // Logical sides only, so the reading direction places them.
    expect(keycap?.className).toMatch(/(^| )ms-1( |$)/);
    expect(keycap?.className).toMatch(/(^| )-me-1\.5( |$)/);
    const route = routeOf(button);
    expect(route?.className).toContain("inset-x-1.5");
    expect(route?.className).not.toMatch(/(^| )-?(left|right|ml|mr)-/);
    // A row that starts at the inline start: the line first, then its head.
    expect(route?.firstElementChild).toBe(lineOf(button));
    expect(route?.lastElementChild?.className).toContain("-ms-0.5");
  });

  it("is the core only: the types refuse the main action on any other variant", () => {
    void (<Button isMainAction>Publish</Button>);
    void (<Button isMainAction variant="core" />);
    // @ts-expect-error a secondary button is never the main action
    void (<Button isMainAction variant="secondary" />);
    // @ts-expect-error nor a destructive one: danger stays flat, in its confirm step
    void (<Button isMainAction variant="danger" />);
  });
});
