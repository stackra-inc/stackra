---
"@stackra/platform": patch
---

`@stackra/platform` now exports `CaptchaFailedError` (code `captcha_failed`) from `.`, so every product refuses a failed
captcha with the same code instead of declaring its own (STA-3605). It is a `Forbidden` refusal (403), like the other
checks that refuse a request before it runs (`csrf_token_invalid`, `origin_not_allowed`), not retryable as sent (the
form asks for a fresh captcha), and it carries no details. The action that asked throws it when
`CaptchaVerifier.verify` answers `false`; a provider outage still throws a plain `Error`. The package now depends on
`@stackra/errors`, and the manifest lists the new code.
