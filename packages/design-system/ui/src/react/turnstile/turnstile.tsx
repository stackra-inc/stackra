/**
 * Stackra file contract:
 * Purpose: the web `Turnstile`: Cloudflare's Turnstile challenge in a form, loaded from Cloudflare's script on first use
 *          and rendered explicitly, which puts its token in a hidden input named `name`, so the form posts it with the
 *          fields (`<Turnstile name="captchaToken" />`) and the server verifies it with the secret. By default it is
 *          invisible (STA-3681): `interaction-only`, so a box shows only when Cloudflare asks the visitor to act; the
 *          check runs on mount (`execution` `render`), so the token is ready before the visitor submits; an expiring
 *          token is renewed with no visible change (`refresh-expired` `auto`); and it speaks the page's language and
 *          scheme from the nearest DesignSystemProvider. `ref` holds a `TurnstileHandle` whose `waitForToken` lets a
 *          submit wait quietly for a check that is still finishing.
 * Boundary: no dependency: the script is added once per page, and each widget is removed when its component unmounts.
 *           Renders an empty box on the server and fills it in the browser; the box has no size of its own, so it
 *           takes no room until Cloudflare shows a challenge in it (`data-state` is `interactive` while one is up).
 *           The page's CSP must allow `https://challenges.cloudflare.com` in `script-src`, `frame-src` and
 *           `connect-src`. Without a site key it draws nothing and warns, so the server's verification refuses the
 *           post. A failed challenge goes to `onError` and is marked handled, so Cloudflare's script does not throw it
 *           on the page. Every render option and callback Cloudflare takes is a prop; `appearance="always"` opts back
 *           into the always-visible box.
 * Runtime: browser
 * Governing contract: ADR 0165 (decision 2: form adapters in @stackra/ui); owner decision 12 of 2026-10-25 (Turnstile
 *                     in `./react`); ADR 0302 (decision 3); STA-3681 (lifted from tanel-hq/agentic #163).
 */
import { type ReactElement, use, useEffect, useImperativeHandle, useRef, useState } from "react";

import { DesignSystemContext } from "#react/design-system-provider/design-system-context";
import type { TurnstileHandle } from "#react/turnstile/turnstile-handle.type";
import { turnstileRenderOptions } from "#react/turnstile/turnstile-render-options.function";
import { TurnstileTimeoutError } from "#react/turnstile/turnstile-timeout-error";
import type { TurnstileProps } from "#react/turnstile/turnstile.props";

/** The part of Cloudflare's `window.turnstile` this component calls. */
interface TurnstileApi {
  /** Draws a widget into `container`; returns its id. */
  render: (container: HTMLElement, options: Readonly<Record<string, unknown>>) => string;
  /** Removes the widget with `id`. */
  remove: (id: string) => void;
  /** Clears the widget's token and runs its check again. */
  reset?: (id: string) => void;
  /** Runs the check of a widget rendered with `execution: "execute"`. */
  execute?: (container: HTMLElement | string) => void;
}

/** Cloudflare's script, in explicit mode so the component decides where and when a widget draws. */
const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/** How long `waitForToken` waits by default, in milliseconds (a network wait, not motion). */
// oxlint-disable-next-line stackra/no-literal-duration -- a network wait for Cloudflare's token, not motion
const DEFAULT_WAIT_MS = 5000;

// shortcut: the Vite public env name the template's EnvConfig maps (`turnstileSiteKey`), read from `import.meta.env`,
// which Vite fills at build time and other bundlers leave undefined. Upgrade when gen hands the site key to
// @stackra/ui's configuration.
const PUBLIC_SITE_KEY = (
  import.meta as unknown as { env?: Readonly<Record<string, string | undefined>> }
).env?.VITE_TURNSTILE_SITE_KEY;

/** The page's one load of the script; cleared on failure so a later widget tries again. */
let loading: Promise<TurnstileApi> | undefined;

/** Cloudflare's API once its script has run. */
function loadTurnstile(): Promise<TurnstileApi> {
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.addEventListener("load", () => {
      const api = (window as unknown as { turnstile?: TurnstileApi }).turnstile;
      if (api) resolve(api);
      else reject(new Error("Cloudflare's Turnstile script ran but defined no `turnstile`"));
    });
    script.addEventListener("error", () => {
      loading = undefined;
      reject(new Error("Cloudflare's Turnstile script did not load"));
    });
    document.head.append(script);
  });
  return loading;
}

/** Cloudflare Turnstile, posting its token under `name`; invisible unless Cloudflare needs the visitor. */
export function Turnstile({
  name = "cf-turnstile-response",
  siteKey = PUBLIC_SITE_KEY,
  onSuccess,
  onError,
  onExpired,
  onBeforeInteractive,
  onAfterInteractive,
  onTimeout,
  onUnsupported,
  ref,
  ...options
}: TurnstileProps): ReactElement {
  const container = useRef<HTMLDivElement>(null);
  // The provider's scheme and locale, so the challenge matches the page (STA-3343: not the browser's language).
  const design = use(DesignSystemContext);
  const theme = design?.resolvedColorScheme ?? "auto";
  const language = design?.locale ?? "auto";
  const [isInteractive, setInteractive] = useState(false);

  // The latest handlers, read by the widget's callbacks, which are set once per render of the widget.
  const handlers = useRef({
    onSuccess,
    onError,
    onExpired,
    onBeforeInteractive,
    onAfterInteractive,
    onTimeout,
    onUnsupported,
  });
  // oxlint-disable-next-line react/refs -- reason: the widget's callbacks read the latest handlers; the ref is never read to render
  handlers.current = {
    onSuccess,
    onError,
    onExpired,
    onBeforeInteractive,
    onAfterInteractive,
    onTimeout,
    onUnsupported,
  };

  // The live token and the waits for the next one; kept in refs so a new token never re-renders the form.
  const token = useRef<string | undefined>(undefined);
  const waiters = useRef(new Set<(value: string) => void>());
  const widget = useRef<{ api: TurnstileApi; id: string } | undefined>(undefined);

  useImperativeHandle(
    ref,
    (): TurnstileHandle => ({
      waitForToken: (timeoutMs = DEFAULT_WAIT_MS) =>
        token.current === undefined
          ? new Promise<string>((resolve, reject) => {
              // The clock is read through this box, so `settle` can stop a timer started after it is made.
              const clock: { timer?: ReturnType<typeof setTimeout> } = {};
              // Resolves the wait with the token the check just produced, and stops the clock.
              const settle = (value: string) => {
                clearTimeout(clock.timer);
                resolve(value);
              };
              // Gives up quietly after `timeoutMs`: the caller shows its own message, not a bot-check error.
              clock.timer = setTimeout(() => {
                waiters.current.delete(settle);
                reject(new TurnstileTimeoutError(timeoutMs));
              }, timeoutMs);
              waiters.current.add(settle);
            })
          : Promise.resolve(token.current),
      getToken: () => token.current,
      reset: () => {
        token.current = undefined;
        if (widget.current) widget.current.api.reset?.(widget.current.id);
      },
      execute: () => {
        if (widget.current && container.current) widget.current.api.execute?.(container.current);
      },
    }),
    [],
  );

  // The render options as one key, so the widget is drawn again only when one of them really changes.
  const rendered = JSON.stringify({ name, siteKey, theme, language, options });

  useEffect(() => {
    const {
      name: field,
      siteKey: key,
      theme: scheme,
      language: tongue,
      options: set,
    } = JSON.parse(rendered) as {
      name: string;
      siteKey: string | undefined;
      theme: "light" | "dark" | "auto";
      language: string;
      options: Parameters<typeof turnstileRenderOptions>[2];
    };
    if (!key) {
      // oxlint-disable-next-line no-console -- reason: a developer warning; @stackra/ui has no logger dependency
      console.warn("@stackra/ui: Turnstile has no site key, so it draws nothing.");
      return undefined;
    }
    let isMounted = true;
    let widgetId: string | undefined;
    let api: TurnstileApi | undefined;
    loadTurnstile()
      .then((loaded) => {
        api = loaded;
        if (!isMounted || !container.current) return;
        widgetId = loaded.render(container.current, {
          ...turnstileRenderOptions(key, field, set, { theme: scheme, language: tongue }),
          callback: (value: string) => {
            token.current = value;
            for (const settle of waiters.current) settle(value);
            waiters.current.clear();
            handlers.current.onSuccess?.(value);
          },
          // A truthy return tells Cloudflare the error is handled, so its script does not throw it uncaught.
          "error-callback": (code: string) => {
            token.current = undefined;
            handlers.current.onError?.(code);
            return true;
          },
          "expired-callback": () => {
            token.current = undefined;
            handlers.current.onExpired?.();
          },
          "before-interactive-callback": () => {
            setInteractive(true);
            handlers.current.onBeforeInteractive?.();
          },
          "after-interactive-callback": () => {
            setInteractive(false);
            handlers.current.onAfterInteractive?.();
          },
          "timeout-callback": () => handlers.current.onTimeout?.(),
          "unsupported-callback": () => handlers.current.onUnsupported?.(),
        });
        widget.current = { api: loaded, id: widgetId };
      })
      // oxlint-disable-next-line no-console -- reason: a developer warning; @stackra/ui has no logger dependency
      .catch((error: unknown) => console.warn(`@stackra/ui: ${String(error)}`));
    return () => {
      isMounted = false;
      token.current = undefined;
      widget.current = undefined;
      if (widgetId !== undefined) api?.remove(widgetId);
    };
  }, [rendered]);

  // No size and no padding of its own: invisible, it takes no room; Cloudflare's box fills it when a challenge shows.
  return (
    <div
      ref={container}
      data-slot="turnstile"
      data-state={isInteractive ? "interactive" : "idle"}
    />
  );
}
