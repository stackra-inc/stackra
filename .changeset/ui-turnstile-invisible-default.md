---
"@stackra/ui": minor
---

`Turnstile` is invisible by default (STA-3681). It renders with `appearance: "interaction-only"` (a box shows only
when Cloudflare asks the visitor to act, and takes no room until then), `execution: "render"` (the check runs on
mount, so the token is ready before a submit) and `refresh-expired: "auto"` (an expiring token is renewed with no
visible change). Its theme and language follow the nearest `DesignSystemProvider`. Every Cloudflare render option
and callback is now a prop (`appearance`, `execution`, `refreshExpired`, `refreshTimeout`, `theme`, `language`,
`size`, `action`, `cData`, `tabIndex`, `responseField`, `retry`, `retryInterval`, `feedbackEnabled`, `onSuccess`,
`onExpired`, `onBeforeInteractive`, `onAfterInteractive`, `onTimeout`, `onUnsupported`). A `ref` holds a
`TurnstileHandle` with `waitForToken(timeoutMs)`, `getToken`, `reset` and `execute`, and `waitForTurnstileToken(form)`
does the same wait from a form; both reject with `TurnstileTimeoutError` so a submit can wait quietly instead of
showing a bot-check error. Pass `appearance="always"` to keep the old always-visible box.
