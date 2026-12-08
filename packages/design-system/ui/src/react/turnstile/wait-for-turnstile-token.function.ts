/**
 * Stackra file contract:
 * Purpose: `waitForTurnstileToken`, the form-side wait for a Turnstile token: it resolves with the token in `form`'s
 *          hidden field (`name`) as soon as one is there and rejects with a `TurnstileTimeoutError` after `timeoutMs`.
 *          A form whose visitor submits before the invisible check has finished waits here, with its button busy,
 *          instead of refusing at once (STA-3681, lifted from tanel-hq/agentic #163).
 * Boundary: polls the form every `intervalMs`; no state of its own. The token is single use and only returned, never
 *           stored or logged. A component that holds the widget's `ref` can call `TurnstileHandle.waitForToken`
 *           instead, which needs no polling.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3681.
 */
import { TurnstileTimeoutError } from "#react/turnstile/turnstile-timeout-error";

/** How long a submit waits by default, in milliseconds (a network wait, not motion). */
// oxlint-disable-next-line stackra/no-literal-duration -- a network wait for Cloudflare's token, not motion
const DEFAULT_TIMEOUT_MS = 5000;

/** How often the form is read again, in milliseconds. */
// oxlint-disable-next-line stackra/no-literal-duration -- a polling interval for the hidden field, not motion
const DEFAULT_INTERVAL_MS = 100;

/** The token in `form`'s field `name`, or `undefined` while it is empty. */
function tokenIn(form: HTMLFormElement, name: string): string | undefined {
  const value = new FormData(form).get(name);
  return typeof value === "string" && value !== "" ? value : undefined;
}

/**
 * Waits for the Turnstile token to reach `form`.
 *
 * @param form - The form the widget sits in (take it from the submit event before awaiting).
 * @param options.name - The field the widget posts its token under; Cloudflare's `cf-turnstile-response` by default.
 * @param options.timeoutMs - How long to wait, in milliseconds; 5000 by default.
 * @param options.intervalMs - How often to read the form again, in milliseconds; 100 by default.
 * @returns The token.
 * @throws TurnstileTimeoutError when no token arrived in time.
 */
export function waitForTurnstileToken(
  form: HTMLFormElement,
  {
    name = "cf-turnstile-response",
    timeoutMs = DEFAULT_TIMEOUT_MS,
    intervalMs = DEFAULT_INTERVAL_MS,
  }: { readonly name?: string; readonly timeoutMs?: number; readonly intervalMs?: number } = {},
): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const first = tokenIn(form, name);
    if (first !== undefined) {
      resolve(first);
      return;
    }
    const startedAt = Date.now();
    const timer = setInterval(() => {
      const token = tokenIn(form, name);
      if (token !== undefined) {
        clearInterval(timer);
        resolve(token);
      } else if (Date.now() - startedAt >= timeoutMs) {
        clearInterval(timer);
        reject(new TurnstileTimeoutError(timeoutMs));
      }
    }, intervalMs);
  });
}
