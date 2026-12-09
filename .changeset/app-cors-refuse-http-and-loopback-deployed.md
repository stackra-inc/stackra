---
"@stackra/app": minor
---

`CorsConfig` (`app.cors`) now refuses an `http:` origin and a loopback origin (`localhost`, `*.localhost`,
`127.0.0.0/8`, `[::1]`) in a deployed environment (STA-3919). Credentials default to on, so a local origin copied into
a runway file used to get credentialed CORS. When `STACKRA_ENVIRONMENT` is `preview`, `staging` or `production`, such an
`allowedOrigins` entry fails boot with a `ConfigInvalidError` that names the entry (`allowedOrigins.1`) and the value to
set: the `https` origin of the deployed app (`config.app.cors.allowedOrigins`). Dev and test keep local origins. There
is no override. New `CorsOptions.environment`, read from `STACKRA_ENVIRONMENT` only. Upgrade note: "Upgrade to 0.37",
change 8.
