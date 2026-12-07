---
"@stackra/platform": patch
---

`DriverName<CaptchaVerifier>` is now `"memory" | "turnstile"` instead of `never` (STA-3600). The package registers its
two captcha drivers in the `DriverRegistry` under `platform.CaptchaVerifier`, and `./contracts` exports the names as
`CaptchaVerifierDriverName`, so a service can declare `captcha: DriverName<CaptchaVerifier> = "turnstile"` in its config
schema and pick the driver per environment in its runway values. A type test keeps the names in step with the
candidates in the committed manifest.
