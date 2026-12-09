---
"@stackra/platform": minor
---

`TurnstileCaptchaVerifierDriver` now calls Cloudflare's siteverify through `outboundFetch` of `@stackra/transport` (ADR 0260, amendment 2026-12-09, STA-3923) with a configured timeout instead of a hard-coded five seconds. New configuration `CaptchaConfig` (`platform.captcha`, exported from `.` with its shipped schema `CaptchaConfig$`) with one field, `verifyTimeout` (a `Duration`, default `OUTBOUND_DEFAULTS.authTimeout`, 5 seconds, at most 5 minutes). The driver now takes `(secrets: SecretStore, config: CaptchaConfig)`, and the manifest lists the new dependency, so gen wires it. A verification past the timeout throws the transport's `RequestTimedOutError`, a network failure `UpstreamUnreachableError`, never a failed captcha.

Upgrade note: regenerate the wiring (`stackra gen`) so the driver receives `CaptchaConfig`; a host that builds the driver itself passes `buildConfig(CaptchaConfig)` as the second argument. Set `platform.captcha.verifyTimeout` only to change the 5-second default.
