---
"@stackra/coding-standard": minor
"@stackra/oxlint-config": minor
---

Two new house rules, at error under `packages/` in the base preset (ADR 0260 amendment 2026-12-09, STA-3923). `stackra/no-raw-fetch` refuses a call of the global `fetch` (bare, `globalThis.`, `window.`, `self.`) and the global handed on as a value (`fetcher = fetch`, `options.fetch ?? fetch`): call `outboundFetch` from `@stackra/transport` with a timeout from the package's configuration. A method named `fetch`, a file's own `fetch` binding, tests, test doubles, generated code and tooling are not checked. `stackra/aws-client-options` refuses an AWS SDK v3 client (`new S3Client(...)`, `new KMS(...)`, static or dynamic `@aws-sdk/client-*` import) whose options do not come from `awsClientOptions`.

Upgrade note: the preset turns both rules off outside `packages/`, so an app's own code is unaffected. The call sites that existed on 2026-12-09 are listed in the preset's `LEGACY_OUTBOUND` override, which only shrinks as they move to `outboundFetch`.
