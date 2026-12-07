---
"@stackra/tenancy": minor
"@stackra/infra-cloudflare": minor
---

Ship the custom-hostname lifecycle (Cloudflare for SaaS) in `@stackra/tenancy` (STA-3549). `.` adds the
`CustomHostnames` port with `CloudflareCustomHostnamesDriver` (fetch only, so it runs on Node and Workers) and
`MemoryCustomHostnamesDriver`, `CustomHostnamesConfig` (`tenancy.custom_hostnames`: the driver, the SaaS zone, the
`TENANCY_CLOUDFLARE_API_TOKEN` secret, the TLS floor and the timeout), the `CustomHostname` and `DnsTxtRecord` types with the `TlsVersion` and `DnsTxtRecordPurpose` enums, and
the `CustomHostnameInvalidError`, `CustomHostnameTakenError` and `CustomHostnamesUnavailableError` refusals. `./node`
adds `PollCustomHostnameQuery` (`tenancy.custom_hostname.poll@1`), which answers a hostname's state and the TXT records
still to add, only in its own tenant. The pure helpers `customHostnameRequest`, `customHostnameState` and
`CustomHostnameState` move from `@stackra/infra-cloudflare` to `@stackra/tenancy`: import them from
`@stackra/tenancy` instead. `customHostnameRequest` now refuses malformed input with `CustomHostnameInvalidError`
(field errors by name) instead of `CloudflareConfigInvalidError`. In `@stackra/infra-cloudflare`, `accessGate` and
`workerAccess` now declare their Access applications through one internal `selfHostedAccessApplication` helper; the
declared resources are unchanged.
