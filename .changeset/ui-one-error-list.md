---
"@stackra/ui": minor
---

One error list (STA-3746): a failure reads the same in a toast, inline and on an error page, on web and native.
`failureOf(error, { codes })` sorts any caught value (a refusal or ADR 0140 envelope by code, then category, an HTTP
status, a transport or `fetch` network failure, anything else as `server`) into a `FailureKind` (`validation`,
`permission`, `entitlement`, `expired`, `not-found`, `conflict`, `rate-limited`, `network`, `unavailable`,
`integration`, `server`) with its one `FailureStep` (`retry`, `reload`, `sign-in`, `settings` or `none`), and reads the
code, the reference (`correlationId`) and the field errors it carried; the app's own codes win. Each kind is worded
once under `ui::failure` in all seven locales. `toast.failure(error, { onStep })`, the new `InlineError` and
`ErrorState` read those words and draw the next step when the app says what it does (`onStep`). `ErrorState` now takes
an `error` alone (its `title` is optional: the kind's words fill it), and shows a `reference` with a copy button under
the message (STA-3360). `useFailure(error)` gives any other part the failure and its words.
