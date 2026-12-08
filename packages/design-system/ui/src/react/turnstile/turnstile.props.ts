/**
 * Stackra file contract:
 * Purpose: `TurnstileProps`, the props of the web `Turnstile` in `turnstile.tsx`: the form field, the site key, every
 *          render option Cloudflare's `turnstile.render` takes, every callback it calls, and a `ref` to the
 *          `TurnstileHandle` (`waitForToken`, `getToken`, `reset`, `execute`).
 * Boundary: types only; the component and the `./react` entry import it from here. The defaults are the invisible
 *           flow (STA-3681): `appearance` `interaction-only`, `execution` `render`, `refreshExpired` `auto`, and the
 *           theme and language of the nearest DesignSystemProvider.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0165 (decision 2: form adapters in
 *          @stackra/ui); owner decision 12 of 2026-10-25 (Turnstile in `./react`); ADR 0302 (decision 3); STA-3681;
 *          Cloudflare Turnstile client-side rendering configurations.
 */
import type { Ref } from "react";

import type { TurnstileHandle } from "#react/turnstile/turnstile-handle.type";

/** Props of the web Turnstile. */
export interface TurnstileProps {
  /** The name the token is posted under; Cloudflare's own `cf-turnstile-response` when left out. */
  readonly name?: string | undefined;
  /** The site key; the app's `VITE_TURNSTILE_SITE_KEY` when left out. */
  readonly siteKey?: string | undefined;
  /**
   * When the widget shows. `interaction-only` (the default) keeps it invisible and takes no room in the layout until
   * Cloudflare asks the visitor to act, then shows it at once; `always` shows the box the whole time (the old
   * default, to opt back into a visible widget); `execute` shows it only while a check runs.
   */
  readonly appearance?: "always" | "execute" | "interaction-only" | undefined;
  /**
   * When the check runs. `render` (the default) starts it as soon as the widget mounts, so the token is ready before
   * the visitor submits; `execute` waits for `TurnstileHandle.execute()`.
   */
  readonly execution?: "render" | "execute" | undefined;
  /**
   * What happens when a token expires (after about 300 seconds). `auto` (the default) gets a new one with no visible
   * change; `manual` asks the visitor to refresh; `never` leaves it expired.
   */
  readonly refreshExpired?: "auto" | "manual" | "never" | undefined;
  /** What happens when an interactive challenge times out. Cloudflare's own `auto` when left out. */
  readonly refreshTimeout?: "auto" | "manual" | "never" | undefined;
  /**
   * The widget's colours. Defaults to the nearest DesignSystemProvider's light or dark scheme, or Cloudflare's `auto`
   * (the browser's preference) without a provider.
   */
  readonly theme?: "light" | "dark" | "auto" | undefined;
  /**
   * The widget's language, a BCP 47 tag such as `ar` or `en-US`. Defaults to the nearest DesignSystemProvider's
   * locale, so the challenge speaks the page's language, not the browser's; Cloudflare's `auto` without a provider.
   */
  readonly language?: string | undefined;
  /** The widget's size once it shows: `normal`, `flexible` (as wide as its container) or `compact`. */
  readonly size?: "normal" | "flexible" | "compact" | undefined;
  /** A label (up to 32 letters, digits, `_` or `-`) that the server's verification returns, to tell widgets apart. */
  readonly action?: string | undefined;
  /** Customer data (up to 255 letters, digits, `_` or `-`) that the server's verification returns. */
  readonly cData?: string | undefined;
  /** The widget's tab index, for a form that sets its own tab order. */
  readonly tabIndex?: number | undefined;
  /** False to leave out the hidden response input entirely (the token then reaches the app only through callbacks). */
  readonly responseField?: boolean | undefined;
  /** Whether a failed check retries on its own (`auto`, Cloudflare's default) or waits for the visitor (`never`). */
  readonly retry?: "auto" | "never" | undefined;
  /** The wait between automatic retries, in milliseconds (Cloudflare's default when left out). */
  readonly retryInterval?: number | undefined;
  /** False to hide Cloudflare's feedback report when a check fails. */
  readonly feedbackEnabled?: boolean | undefined;
  /** Called with the token each time the check passes, including after an automatic refresh. */
  readonly onSuccess?: ((token: string) => void) | undefined;
  /**
   * Called with Cloudflare's error code when the challenge fails (a refused visitor, a network error); the form then
   * has no token, so the server refuses the post.
   */
  readonly onError?: ((code: string) => void) | undefined;
  /** Called when the token expires; with `refreshExpired` `auto` a new one follows through `onSuccess`. */
  readonly onExpired?: (() => void) | undefined;
  /** Called just before Cloudflare shows a challenge the visitor must answer (the widget becomes visible). */
  readonly onBeforeInteractive?: (() => void) | undefined;
  /** Called once that challenge has gone (the widget hides again under `interaction-only`). */
  readonly onAfterInteractive?: (() => void) | undefined;
  /** Called when an interactive challenge timed out without an answer. */
  readonly onTimeout?: (() => void) | undefined;
  /** Called when the visitor's browser cannot run Turnstile. */
  readonly onUnsupported?: (() => void) | undefined;
  /** A handle to wait for the token, read it, reset the widget or run a deferred check. */
  readonly ref?: Ref<TurnstileHandle> | undefined;
}
