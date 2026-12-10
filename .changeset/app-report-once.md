---
"@stackra/app": minor
---

Each boundary reports an unexpected error exactly once (STA-3953). `answerFailure`, `serveTypedCall`, the Workers service's `queue` and `scheduled`, the Workers bundle and the desktop and web Worker apps report through `reportOnce`, so a Workers cron step reported by its dispatcher is no longer reported again. `handlers.run` reports a rejection that is neither a refusal nor an aborted request once, so an Encore cron job or topic subscription failure is reported. The server `createApp` installs the process handlers (removed by `close()`), the browser `createApp` and `hydrateRoute` install the page handlers, and the native `createApp` installs the React Native handlers. With no reporter bound, the console fallback writes the whole error only in `dev` or `test`; elsewhere it writes one `errors.unreported` line with the name, code and correlation id. See the 0.38 upgrade note, "Every error is reported once; refusal details are redacted on the wire".
