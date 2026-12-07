/**
 * Stackra file contract:
 * Purpose: proves `useFullscreenEnabled` answers `false` on the server (so a prerendered page draws no full-screen
 *          control) and the browser's own `document.fullscreenEnabled` on the client, `undefined` included where the
 *          engine lacks the property (STA-3479).
 * Boundary: jsdom; `renderToString` stands for the server, `render` for a client render after hydration. The property
 *           is defined and removed on `document` per test.
 * Runtime: browser
 * Governing contract: React's hydration contract; ADR 0022 (test placement); STA-3479.
 */
// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { renderToString } from "react-dom/server";

import { useFullscreenEnabled } from "#react/hooks/use-fullscreen-enabled";

/** Writes the hook's answer as text, so both renderers can show it. */
function Probe() {
  return <output>{String(useFullscreenEnabled())}</output>;
}

describe("useFullscreenEnabled", () => {
  afterEach(() => {
    Reflect.deleteProperty(document, "fullscreenEnabled");
  });

  it("answers false on the server, whatever the browser allows", () => {
    Object.defineProperty(document, "fullscreenEnabled", { value: true, configurable: true });
    expect(renderToString(<Probe />)).toBe("<output>false</output>");
  });

  it("answers the browser's own value on the client", () => {
    Object.defineProperty(document, "fullscreenEnabled", { value: true, configurable: true });
    const allowed = render(<Probe />);
    expect(allowed.container.textContent).toBe("true");
    allowed.unmount();
    Object.defineProperty(document, "fullscreenEnabled", { value: false, configurable: true });
    const refused = render(<Probe />);
    expect(refused.container.textContent).toBe("false");
    refused.unmount();
    // An engine without the property (jsdom itself) answers undefined; each caller decides what that means.
    Reflect.deleteProperty(document, "fullscreenEnabled");
    expect(render(<Probe />).container.textContent).toBe("undefined");
  });
});
