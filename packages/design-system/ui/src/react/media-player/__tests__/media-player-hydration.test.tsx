/**
 * Stackra file contract:
 * Purpose: proves a prerendered web MediaPlayer hydrates (STA-3479): the server's markup has no full-screen button,
 *          hydrating it in a browser that allows full screen raises no hydration mismatch, and the button appears on
 *          the render right after hydration. The hook under it (`useFullscreenEnabled`, shared with the DataView's
 *          full-screen tool) has its own test.
 * Boundary: jsdom. The "server" is `renderToString` (React's server renderer, which reads the hook's server
 *           snapshot); the "browser" is `hydrateRoot` over that HTML with `document.fullscreenEnabled` set to true. A
 *           mismatch would surface through `onRecoverableError` (minified error #418 in production builds).
 * Runtime: browser
 * Governing contract: React's hydration contract; WCAG 2.2 SC 4.1.2; ADR 0022 (test placement); STA-3479.
 */
// @vitest-environment jsdom
import { act, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";

import { MediaPlayer } from "#react/media-player/media-player";

describe("MediaPlayer hydration (web, STA-3479)", () => {
  beforeEach(() => {
    Object.defineProperty(document, "fullscreenEnabled", { value: true, configurable: true });
  });

  afterEach(() => {
    Reflect.deleteProperty(document, "fullscreenEnabled");
    document.body.innerHTML = "";
  });

  it("serves no full-screen button, hydrates without a mismatch, then offers it", async () => {
    const player = <MediaPlayer src="/studio.mp4" label="Watch the studio build" />;
    const html = renderToString(player);
    const host = document.createElement("div");
    host.innerHTML = html;
    document.body.append(host);
    // The server could not know the browser allows full screen, so it drew no button.
    expect(host.querySelector('[aria-label="Full screen"]')).toBeNull();

    const recoverable = vi.fn();
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(host, player, { onRecoverableError: recoverable });
    });
    try {
      // No mismatch: React kept the server's markup instead of re-rendering the page on the client.
      expect(recoverable).not.toHaveBeenCalled();
      expect(errors).not.toHaveBeenCalled();
      // Once hydrated, the browser's own answer draws the button.
      expect(screen.getByRole("button", { name: "Full screen" })).toBeTruthy();
    } finally {
      errors.mockRestore();
      act(() => root?.unmount());
    }
  });
});
