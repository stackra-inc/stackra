---
"@stackra/runway": minor
"@stackra/cli": minor
"@stackra/repo-checks": patch
---

Replace the retired `mintlify` Runway docs target with `fumadocs` (ADR 0514) and add a dedicated `static-site` target for prerendered and static asset exports (ADR 0284).

- **New `static-site` target & `DeployKind.Static`**: adds `targets["static-site"]` (`STATIC_SITE_SETTINGS_SCHEMA`), `renderStaticSiteWranglerConfig`, and `StaticSiteProviderDriver` supporting `build`, `outputDir`, `notFound` (`404-page` | `single-page-application` | `none`), `htmlHandling`, `domain`, `routes`, `deployOn` (`pull-request` | `merge-to-main` | `promote`), `checks`, single-site or multi-`members`, and Cloudflare Workers static assets (default) or Cloudflare Pages (`provider: "cloudflare-pages"`).
- **`fumadocs` replaces `mintlify`**: removes `targets.mintlify`, `MintlifyProviderDriver`, and `mintlifyProjectDir`, replacing them with `targets.fumadocs` (`FUMADOCS_SETTINGS_SCHEMA`), `FumadocsProviderDriver` (delegating to `StaticSiteProviderDriver` with Fumadocs defaults), and `fumadocsProjectDir`.
- **Breaking-change note (pre-1.0)**: removing `targets.mintlify` and `MintlifyProviderDriver` is a breaking schema/API removal (previously deprecated with a one-release notice); under Stackra's `0.x` fixed version group (`@stackra/*`), this ships as a `minor` bump (`0.37.1` -> `0.38.0`). If Stackra's release policy treats breaking removals as `major`, adjust this changeset to `major`.
