/**
 * Stackra file contract:
 * Purpose: `turnstileRenderOptions`, the options a web `Turnstile` hands Cloudflare's `turnstile.render`: the invisible
 *          defaults (`appearance` `interaction-only`, `execution` `render`, `refresh-expired` `auto`, STA-3681), the
 *          theme and language, then every render option the caller set, in Cloudflare's own names.
 * Boundary: a pure mapping from props to Cloudflare's option names; the callbacks are the component's and are added
 *           after, so the caller's own handlers are called from them. An option left `undefined` is left out, so
 *           Cloudflare's default applies.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3681;
 *          Cloudflare Turnstile client-side rendering configurations.
 */
import { omitUndefined } from "#core/functions/omit-undefined.function";
import type { TurnstileProps } from "#react/turnstile/turnstile.props";

/** The props that become Cloudflare render options (everything but the callbacks and the ref). */
type RenderOptionProps = Omit<
  TurnstileProps,
  | "onSuccess"
  | "onError"
  | "onExpired"
  | "onBeforeInteractive"
  | "onAfterInteractive"
  | "onTimeout"
  | "onUnsupported"
  | "ref"
  | "siteKey"
  | "name"
>;

/**
 * Cloudflare's render options for a widget.
 *
 * @param siteKey - The site key.
 * @param name - The hidden field the token is posted under.
 * @param props - The caller's render options; the invisible defaults fill what it leaves out.
 * @param fallbacks - The theme and language of the nearest DesignSystemProvider (`auto` without one).
 * @returns The options, in Cloudflare's names, without the callbacks.
 */
export function turnstileRenderOptions(
  siteKey: string,
  name: string,
  props: RenderOptionProps,
  fallbacks: { readonly theme: "light" | "dark" | "auto"; readonly language: string },
): Record<string, unknown> {
  return {
    sitekey: siteKey,
    "response-field-name": name,
    // Invisible unless Cloudflare needs the visitor, checked at mount, renewed before it expires (STA-3681).
    appearance: props.appearance ?? "interaction-only",
    execution: props.execution ?? "render",
    "refresh-expired": props.refreshExpired ?? "auto",
    theme: props.theme ?? fallbacks.theme,
    language: props.language ?? fallbacks.language,
    ...omitUndefined({
      "refresh-timeout": props.refreshTimeout,
      size: props.size,
      action: props.action,
      cData: props.cData,
      tabindex: props.tabIndex,
      "response-field": props.responseField,
      retry: props.retry,
      "retry-interval": props.retryInterval,
      "feedback-enabled": props.feedbackEnabled,
    }),
  };
}
