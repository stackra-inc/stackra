---
"@stackra/infra-cloudflare": patch
"@stackra/infra-observability": patch
---

The turbo cache example in `turboCache()` now names `turbo.figentra.com`, the shared main address of the Turborepo remote cache for every Figentra product (STA-3828). Core's own turbo settings (`TURBO_API`, kept with the team `stackra` in the `ci/build/turbo` scope), its uptime monitors and every `# yaml-language-server: $schema=` editor link now name `turbo.figentra.com` and `static.figentra.com`. The old hosts `turbo.stackra.figentra.com` and `static.stackra.figentra.com` stay attached to the same Workers as full aliases, never redirects: the static Worker accepts a schema `$id` on either host (`STATIC_HOSTS`) and serves every path on both, so published schemas already pinned to `static.stackra.figentra.com` keep resolving, and an existing schema's `$id` is not rewritten.

The `@stackra/infra-observability` README example and its core monitoring test now name `turbo.figentra.com` and `static.figentra.com` for the turbo cache and static monitors.
