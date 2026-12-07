/**
 * Stackra file contract:
 * Purpose: `useFullscreenEnabled()`, whether the page may go full screen (`document.fullscreenEnabled`), read so that
 *          a prerendered page hydrates: the server and the first client render both answer `false`, and the browser's
 *          own answer arrives on the render right after hydration.
 * Boundary: the shared React layer of the `./react` entry; browser only in effect, safe on a server. Built on
 *           `useSyncExternalStore` with a server snapshot of `false`: reading `document` during render drew a
 *           full-screen button in the browser's first render that the server had not drawn, and React refused to
 *           hydrate the page (minified error #418) and re-rendered it whole on the client (STA-3479). The value
 *           never changes while a page lives, so the subscription is a no-op. `undefined` is the browser's own
 *           answer where the engine does not implement the property (jsdom, some embedded webviews); callers decide
 *           what it means for them.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); React's hydration contract (the first client render matches the
 *          server's); STA-3479.
 */
import { useSyncExternalStore } from "react";

/** `fullscreenEnabled` never changes while a page lives, so there is nothing to listen to. */
const subscribe = () => () => {};

/** The browser's answer; `undefined` where the engine has no such property. */
const browserSnapshot = (): boolean | undefined =>
  typeof document === "undefined" ? false : (document.fullscreenEnabled as boolean | undefined);

/** The server's answer, also used for the hydrating render: no full screen, so no button is drawn. */
const serverSnapshot = (): boolean => false;

/**
 * Whether the page may go full screen, `false` on the server and while hydrating.
 *
 * @example
 * const fullscreen = useFullscreenEnabled();
 * const canFullscreen = isVideo && fullscreen === true;
 */
export function useFullscreenEnabled(): boolean | undefined {
  return useSyncExternalStore(subscribe, browserSnapshot, serverSnapshot);
}
