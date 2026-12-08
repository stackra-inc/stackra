/**
 * Stackra file contract:
 * Purpose: proves the web `Turnstile` adds Cloudflare's script once, renders a widget with the site key that posts its
 *          token under `name`, removes the widget on unmount, and draws nothing without a site key; and the invisible
 *          default of STA-3681: `interaction-only`, run on mount, renewed before it expires, the provider's theme and
 *          language, every render option and callback as a prop, no reserved space until a challenge shows, and
 *          `waitForToken` (the handle's and the form helper's) resolving with the token or rejecting on a timeout.
 * Boundary: jsdom; Cloudflare's script never loads: the test fires its `load` event after defining a recording
 *           `window.turnstile`, then calls the callbacks the component handed it, as Cloudflare would.
 * Runtime: browser
 * Governing contract: ADR 0165 (decision 2); ADR 0022 (test placement); STA-3681.
 */
// @vitest-environment jsdom
import { act, render, waitFor } from "@testing-library/react";
import { createRef } from "react";

import { DesignSystemContext } from "#react/design-system-provider/design-system-context";
import { Turnstile } from "#react/turnstile/turnstile";
import type { TurnstileHandle } from "#react/turnstile/turnstile-handle.type";
import { TurnstileTimeoutError } from "#react/turnstile/turnstile-timeout-error";
import { waitForTurnstileToken } from "#react/turnstile/wait-for-turnstile-token.function";
import type { DesignSystemState } from "#contracts/types/design-system-state.type";

/** A recording stand-in for Cloudflare's API. */
const api = {
  render: vi.fn((_container: HTMLElement, _options: object) => "widget-1"),
  remove: vi.fn(),
  reset: vi.fn(),
  execute: vi.fn(),
};

/** The callbacks and options of the last widget drawn. */
const lastOptions = () =>
  api.render.mock.calls.at(-1)?.[1] as Readonly<Record<string, unknown>> & {
    readonly callback: (token: string) => void;
    readonly "error-callback": (code: string) => unknown;
    readonly "expired-callback": () => void;
    readonly "before-interactive-callback": () => void;
    readonly "after-interactive-callback": () => void;
    readonly "timeout-callback": () => void;
    readonly "unsupported-callback": () => void;
  };

/** The one script tag Turnstile added. */
const scripts = () =>
  [...document.head.querySelectorAll("script")].filter((script) =>
    script.src.startsWith("https://challenges.cloudflare.com/turnstile/"),
  );

/** A provider value with an Arabic locale on the dark scheme. */
const ARABIC_DARK = { resolvedColorScheme: "dark", locale: "ar" } as unknown as DesignSystemState;

describe("Turnstile (web)", () => {
  it("loads the script once, renders with the site key and removes the widget on unmount", async () => {
    const first = render(<Turnstile name="captchaToken" siteKey="0x4AAA" />);
    render(<Turnstile name="other" siteKey="0x4AAA" />);
    expect(scripts()).toHaveLength(1);

    (window as unknown as { turnstile: typeof api }).turnstile = api;
    scripts()[0]?.dispatchEvent(new Event("load"));

    await waitFor(() => expect(api.render).toHaveBeenCalledTimes(2));
    expect(api.render.mock.calls[0]?.[1]).toMatchObject({
      sitekey: "0x4AAA",
      "response-field-name": "captchaToken",
    });
    first.unmount();
    expect(api.remove).toHaveBeenCalledWith("widget-1");
  });

  it("is invisible by default: interaction-only, run on mount, renewed before it expires (STA-3681)", async () => {
    api.render.mockClear();
    render(<Turnstile siteKey="0x4AAA" />);
    await waitFor(() => expect(api.render).toHaveBeenCalledOnce());
    expect(lastOptions()).toMatchObject({
      appearance: "interaction-only",
      execution: "render",
      "refresh-expired": "auto",
      // No provider: Cloudflare follows the browser.
      theme: "auto",
      language: "auto",
    });
  });

  it("takes the theme and language from the DesignSystemProvider", async () => {
    api.render.mockClear();
    render(
      <DesignSystemContext value={ARABIC_DARK}>
        <Turnstile siteKey="0x4AAA" />
      </DesignSystemContext>,
    );
    await waitFor(() => expect(api.render).toHaveBeenCalledOnce());
    expect(lastOptions()).toMatchObject({ theme: "dark", language: "ar" });
  });

  it("passes every render option it is given, in Cloudflare's names, over the defaults", async () => {
    api.render.mockClear();
    render(
      <Turnstile
        siteKey="0x4AAA"
        appearance="always"
        execution="execute"
        refreshExpired="manual"
        refreshTimeout="never"
        theme="light"
        language="fr"
        size="flexible"
        action="sign_in"
        cData="beta"
        tabIndex={0}
        responseField={false}
        retry="never"
        retryInterval={2000}
        feedbackEnabled={false}
      />,
    );
    await waitFor(() => expect(api.render).toHaveBeenCalledOnce());
    expect(lastOptions()).toMatchObject({
      appearance: "always",
      execution: "execute",
      "refresh-expired": "manual",
      "refresh-timeout": "never",
      theme: "light",
      language: "fr",
      size: "flexible",
      action: "sign_in",
      cData: "beta",
      tabindex: 0,
      "response-field": false,
      retry: "never",
      "retry-interval": 2000,
      "feedback-enabled": false,
    });
  });

  it("hands every callback to its prop and marks a failed challenge handled", async () => {
    const calls: string[] = [];
    api.render.mockClear();
    render(
      <Turnstile
        siteKey="2x00000000000000000000AB"
        onSuccess={(token) => calls.push(`success ${token}`)}
        onError={(code) => calls.push(`error ${code}`)}
        onExpired={() => calls.push("expired")}
        onBeforeInteractive={() => calls.push("before")}
        onAfterInteractive={() => calls.push("after")}
        onTimeout={() => calls.push("timeout")}
        onUnsupported={() => calls.push("unsupported")}
      />,
    );
    await waitFor(() => expect(api.render).toHaveBeenCalledOnce());
    const options = lastOptions();
    act(() => {
      options.callback("tok-1");
      expect(options["error-callback"]("600010")).toBe(true);
      options["expired-callback"]();
      options["before-interactive-callback"]();
      options["after-interactive-callback"]();
      options["timeout-callback"]();
      options["unsupported-callback"]();
    });
    expect(calls).toEqual([
      "success tok-1",
      "error 600010",
      "expired",
      "before",
      "after",
      "timeout",
      "unsupported",
    ]);
  });

  it("reserves no space while invisible and marks the box only while a challenge is up", async () => {
    api.render.mockClear();
    const { container } = render(<Turnstile siteKey="0x4AAA" />);
    await waitFor(() => expect(api.render).toHaveBeenCalledOnce());
    const box = container.querySelector<HTMLElement>("[data-slot=turnstile]");
    // No size, padding or class of its own: Cloudflare's box is the only thing that can give it room.
    expect(box?.getAttribute("style")).toBeNull();
    expect(box?.getAttribute("class")).toBeNull();
    expect(box?.dataset["state"]).toBe("idle");
    act(() => lastOptions()["before-interactive-callback"]());
    expect(box?.dataset["state"]).toBe("interactive");
    act(() => lastOptions()["after-interactive-callback"]());
    expect(box?.dataset["state"]).toBe("idle");
  });

  it("waits for the token through its handle, and keeps the refreshed one after an expiry", async () => {
    api.render.mockClear();
    const handle = createRef<TurnstileHandle>();
    render(<Turnstile siteKey="0x4AAA" ref={handle} />);
    await waitFor(() => expect(api.render).toHaveBeenCalledOnce());
    const waiting = handle.current?.waitForToken(1000);
    act(() => lastOptions().callback("tok-1"));
    await expect(waiting).resolves.toBe("tok-1");
    // A token already there resolves at once.
    await expect(handle.current?.waitForToken()).resolves.toBe("tok-1");
    // It expires, then refreshes on its own: the next wait gets the new one.
    act(() => lastOptions()["expired-callback"]());
    expect(handle.current?.getToken()).toBeUndefined();
    const renewed = handle.current?.waitForToken(1000);
    act(() => lastOptions().callback("tok-2"));
    await expect(renewed).resolves.toBe("tok-2");
    // reset and execute reach Cloudflare for this widget.
    handle.current?.reset();
    expect(api.reset).toHaveBeenCalledWith("widget-1");
    expect(handle.current?.getToken()).toBeUndefined();
    handle.current?.execute();
    expect(api.execute).toHaveBeenCalledOnce();
  });

  it("rejects the handle's wait with a TurnstileTimeoutError when no token arrives", async () => {
    api.render.mockClear();
    const handle = createRef<TurnstileHandle>();
    render(<Turnstile siteKey="0x4AAA" ref={handle} />);
    await waitFor(() => expect(api.render).toHaveBeenCalledOnce());
    vi.useFakeTimers();
    try {
      const waiting = handle.current?.waitForToken(200);
      const settled = expect(waiting).rejects.toBeInstanceOf(TurnstileTimeoutError);
      await vi.advanceTimersByTimeAsync(200);
      await settled;
      await expect(waiting).rejects.toMatchObject({ code: "turnstile_timeout", timeoutMs: 200 });
    } finally {
      vi.useRealTimers();
    }
  });

  it("draws nothing without a site key", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { container } = render(<Turnstile siteKey="" />);
    expect(container.firstElementChild?.childElementCount).toBe(0);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

/** A form with the widget's hidden field, empty to start with. */
const formWithField = (name = "cf-turnstile-response") => {
  const form = document.createElement("form");
  const input = document.createElement("input");
  input.type = "hidden";
  input.name = name;
  form.append(input);
  return { form, input };
};

describe("waitForTurnstileToken", () => {
  it("resolves at once when the token is already in the form", async () => {
    const { form, input } = formWithField("captchaToken");
    input.value = "tok-now";
    await expect(waitForTurnstileToken(form, { name: "captchaToken" })).resolves.toBe("tok-now");
  });

  it("resolves as soon as the token reaches the form, and rejects quietly on a timeout", async () => {
    vi.useFakeTimers();
    try {
      const { form, input } = formWithField();
      const waiting = waitForTurnstileToken(form, { timeoutMs: 1000, intervalMs: 100 });
      await vi.advanceTimersByTimeAsync(300);
      input.value = "tok-late";
      await vi.advanceTimersByTimeAsync(100);
      await expect(waiting).resolves.toBe("tok-late");

      const empty = formWithField().form;
      const late = waitForTurnstileToken(empty, { timeoutMs: 500 });
      const settled = expect(late).rejects.toBeInstanceOf(TurnstileTimeoutError);
      await vi.advanceTimersByTimeAsync(600);
      await settled;
    } finally {
      vi.useRealTimers();
    }
  });
});
