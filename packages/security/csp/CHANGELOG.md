# @stackra/csp

## 0.39.0

### Patch Changes

- @stackra/config@0.39.0
  - @stackra/validation@0.39.0

## 0.38.0

### Patch Changes

- @stackra/config@0.38.0
  - @stackra/validation@0.38.0

## 0.37.1

### Patch Changes

- @stackra/config@0.37.1
  - @stackra/validation@0.37.1

## 0.37.0

### Patch Changes

- ed73bf9: **Generated code now typechecks, and every library member checks it.** The `library` preset of `@stackra/typescript-config` includes `.stackra/gen` and `.stackra/entry`, so a type error in what `stackra gen` writes (a schema, its `X$Check`, the wiring) fails the member's own `typecheck` instead of hiding until a consumer builds it. Every member of this repo passes with it (STA-1605).
  
  What gen writes differently:
  
  - **Object and array defaults** are `withDefault(schema)(() => literal)`, a new `@stackra/validation` export (with the type `DefaultLiteral`): the literal is typed by the field's output, so a nested code stays its literal type, a record keeps its value type and a nested `Duration` may be its ISO 8601 text. Before, zod's overloads widened `"page"` to `string` (TS2769).
  - **`X$Check`** leaves out a model's computed getters and reads a generic shape (`ChangeBase<S>`) over `any` arguments (TS2344, TS2314). `Fields` and `InputFields` drop symbol keys such as MikroORM's `[OptionalProps]`.
  - **The `~defaults` brand** is no longer written for a model or a generic shape, and the entity files no longer list it (TS2741, TS2428).
  - **A driver-name field** whose port has no driver reaching the member is `z.string()` instead of `z.enum([])`, which refused every value.
  - **Wiring**: an authored `DriverRegistry` augmentation (a package stand-in naming every driver of its port) is not declared a second time (TS2717); a client entry's same-named driver variant no longer duplicates the neutral one (TS1117); a package's `./worker` driver is listed only in a Worker member's wiring, except a portable one its `./node` entry also exports (`TurnstileCaptchaVerifierDriver`, ADR 0127): the manifest records that entry as `node` (`@stackra/platform`'s is regenerated), and a service or app lists it from `@stackra/platform/node`, so a service injecting `CaptchaVerifier` keeps `turnstile` beside `memory`; an imported class keeps the name its import gives it (`MikroORM` from `@mikro-orm/postgresql`, TS2305). `Wiring.platform` admits `Container`, whose constructor is private.
  - **No module for a member off the container**: a member that does not declare `@stackra/container` gets no `module` class in its manifest, since gen writes it no `module.ts` (TS2307 in `.stackra/entry`).
  
  ### Driver names (manifest change)
  
  A port named after its member (`PlatformPushTransport` of `platform`, `RunwayProvider` of `runway`, `FiscalSigner` of `fiscal`) now also strips the rest of its name from a driver file's stem, as ADR 0263 names drivers by file prefix: `expo-push-transport.driver.ts` is `expo` (was `expo_push_transport`), `cloudflare-workers-provider.driver.ts` is `cloudflare_workers`, `cades-signer.driver.ts` is `cades`. These are the names the packages' own `DriverRegistry` stand-ins already used. A config that selected one of these drivers by its old long name selects it by the short name now; the committed manifests of `@stackra/platform`, `@stackra/runway` and `@stackra/fiscal` are regenerated. These three packages take a minor bump for it. An old name is no longer one of the port's drivers, so the container fails at boot naming the field, the value and the drivers, and never takes another driver in its place. A package that declares a port and the config field that selects its driver, but no driver of it (`@stackra/query`'s `QueueLeader`), now records that field in its manifest with no candidate: a host that lists another package's driver of the port selects it by that field and refuses a name that is none of its drivers, where before it took the only driver whatever the field said.
  
  Package schema fixes the new check found: `@stackra/analytics` destination `include` and `exclude` are optional, as `AnalyticsDestination` states (absent takes every event); `@stackra/panel`'s `pdfPage.heightMm` admits `undefined`; `@stackra/settings` stores a list of strings, as `SettingValue` allows; `@stackra/registry` states a catalogue action's `kind` and `dataClass`.
  
  Upgrading: run `stackra gen` and commit the regenerated manifests. A library member on the `library` preset now typechecks its generated files; fix what it reports in the source gen reads.
- Updated dependencies [12192e7]
- Updated dependencies [ed73bf9]
  - @stackra/config@0.37.0
  - @stackra/validation@0.37.0

## 0.36.1

### Patch Changes

- @stackra/config@0.36.1
  - @stackra/validation@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [b9a59f8]
  - @stackra/config@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [a1f251b]
  - @stackra/config@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- 2677a78: A mail body can now carry HTML that a tenant or a client wrote, safely. `useMail()` returns `richText(html, policy?)`, which renders the HTML only as `@stackra/csp`'s `sanitizeHtml` keeps it (the rich-text allowlist: no script, style, event handler, `style` attribute, image or non-http(s)/mailto link), so a branch's welcome note from the console editor can go into a mail without becoming an XSS hole in the mail client; the sanitized text is in the plain-text part too, and a host may pass a narrower `HtmlPolicy`, which is intersected with the rich-text default so it can never widen it (an `img` with a tracking `src` or a link `target` stays dropped). `@stackra/csp` exports `narrowHtmlPolicy(policy, base?)`, that intersection, for any caller that takes a policy from a host. `@stackra/notifications` now depends on `@stackra/csp`. `@stackra/oxlint-config` turns on `react/no-danger` at error in every `*.mail.tsx`, so a mail body never writes `dangerouslySetInnerHTML` itself: replace any such site with `richText(html)` (STA-2582).

### Patch Changes

- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [422f765]
- Updated dependencies [5ef9f71]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [669ea0d]
- Updated dependencies [5d0e7b5]
- Updated dependencies [3b2742a]
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0

## 0.33.1

### Patch Changes

- @stackra/config@0.33.1
  - @stackra/validation@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
  - @stackra/config@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- @stackra/config@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Patch Changes

- @stackra/config@0.30.0
  - @stackra/validation@0.30.0

## 0.29.0

### Patch Changes

- @stackra/config@0.29.0
  - @stackra/validation@0.29.0

## 0.28.0

### Patch Changes

- @stackra/config@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/config@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- @stackra/config@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/config@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- @stackra/config@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- @stackra/config@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Minor Changes

- 2dd98e6: `sanitizeHtml(html, policy?)` makes rich-text HTML safe to render, with no DOM and no new dependency. It rebuilds the
  output from parsed parts against an allowlist (`RICH_TEXT_HTML_POLICY`: the editor's paragraphs, headings, lists,
  quotes, code, marks and links). Scripts, styles and their content, event handlers, `style`, comments and unknown tags
  are dropped, and a link keeps its `href` only for http(s), mailto, relative or fragment URLs once entities and control
  characters are taken out. `HtmlPolicy` narrows it.
  
  A floor holds under any `HtmlPolicy`: event handlers, `style`, `srcdoc`, `formaction` and the like are never kept,
  script-capable elements always go with their content, and `base`, `meta`, `link`, `embed` and form controls always go.
- 1d5d185: `CspConfig.thirdPartyScripts` is the per-surface third-party script allowlist: each exact https origin with the
  consent category that gates it. A `necessary` script (a payment SDK) always loads; any other (an ad pixel under
  `marketing`) is added to `script-src` only when `CspAdditions.consent` grants its category, so without consent only
  `necessary` scripts load and an unlisted script never does. Wildcards, paths and http are refused at boot.

### Patch Changes

- @stackra/config@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Minor Changes

- e871d59: `frameAncestorsEntry(config, path)` is exported: the `frameAncestors` entry that governs a path (an exact key, else the
  longest `/*` prefix). A runtime uses it to ask its resolver only on a `"request"` path, as the edge Worker does.

### Patch Changes

- Updated dependencies [a785356]
  - @stackra/validation@0.21.0
  - @stackra/config@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [667a3b5]
  - @stackra/validation@0.20.0
  - @stackra/config@0.20.0

## 0.19.0

### Minor Changes

- 581af77: `CspConfig.frameAncestors` lets a path be framed: an exact path or a `/*` prefix maps to `self` and https origins, or
  to `"request"` for framers the runtime resolves per request and passes as `CspAdditions.frameAncestors` with
  `CspAdditions.path`. Every framer must be exactly one origin; a wildcard is refused in configuration and in a
  resolver's output alike. Every other path keeps `frame-ancestors 'none'` and `X-Frame-Options: DENY`;
  `securityHeaders` now takes the same additions and drops `X-Frame-Options` only where a framer is allowed.

### Patch Changes

- 3a894fa: While `reportOnly` is on, `securityHeaders` keeps `X-Frame-Options: DENY` on every path, framed ones included:
  browsers never enforce `frame-ancestors` from a report-only header, so dropping it left a framed path open to every
  site during a rollout. `frameAncestorOrigin` is now exported, so a host can refuse a stored framer (a merchant's embed
  origin) at write time with the same rule the header uses.
- Updated dependencies [cb26737]
  - @stackra/config@0.19.0
  - @stackra/validation@0.19.0

## 0.18.1

### Patch Changes

- @stackra/config@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- @stackra/config@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- @stackra/config@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/config@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- @stackra/config@0.17.0
  - @stackra/validation@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/config@0.16.0

## 0.15.0

### Patch Changes

- @stackra/config@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- @stackra/config@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- @stackra/config@0.14.3
  - @stackra/validation@0.14.3

## 0.14.2

### Patch Changes

- @stackra/config@0.14.2
  - @stackra/validation@0.14.2

## 0.14.1

### Patch Changes

- @stackra/config@0.14.1
  - @stackra/validation@0.14.1

## 0.14.0

### Patch Changes

- @stackra/config@0.14.0
  - @stackra/validation@0.14.0

## 0.13.0

### Patch Changes

- @stackra/config@0.13.0
  - @stackra/validation@0.13.0

## 0.12.0

### Patch Changes

- @stackra/config@0.12.0
  - @stackra/validation@0.12.0

## 0.11.1

### Patch Changes

- @stackra/config@0.11.1
  - @stackra/validation@0.11.1

## 0.11.0

### Patch Changes

- @stackra/config@0.11.0
  - @stackra/validation@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/config@0.10.0
  - @stackra/validation@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [e80a99b]
  - @stackra/validation@0.9.0
  - @stackra/config@0.9.0

## 0.8.0

### Patch Changes

- @stackra/config@0.8.0
  - @stackra/validation@0.8.0

## 0.7.1

### Patch Changes

- @stackra/config@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- @stackra/config@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/config@0.6.1
  - @stackra/validation@0.6.1

## 0.6.0

### Patch Changes

- @stackra/config@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/config@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- @stackra/config@0.5.0
  - @stackra/validation@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [0b660e0]
- Updated dependencies [3c30885]
  - @stackra/validation@0.4.0
  - @stackra/config@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
  - @stackra/config@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Patch Changes

- @stackra/config@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- 2787c1e: Add `@stackra/csp`: one nonce-based Content Security Policy baseline for every web and desktop target.
  `contentSecurityPolicy(csp, { connect, nonce })` prints it with the request's nonce on `script-src` and `style-src`
  and the runtime's and configuration's origins on `connect-src`, `frame-src` and `img-src`; every other directive is
  fixed, and a source that would loosen the policy (a quoted keyword, a bare `*`, a separator) is refused at boot and per
  response. `CspConfig` (key `csp`) holds a host's additions and `reportOnly`, which `cspHeaderName` turns into the
  `Content-Security-Policy-Report-Only` header. `createNonce()` mints 128 random bits per request with Web Crypto. The
  `./react` entry adds `NonceProvider`, `useNonce` and `Style`, a `<style>` element that carries the nonce.
- ffce16f: Add `securityHeaders`, on by default: HSTS (two years, subdomains), `X-Content-Type-Options: nosniff`, a strict
  `Referrer-Policy`, a `Permissions-Policy` that turns powerful features off, `Cross-Origin-Opener-Policy: same-origin`
  and `X-Frame-Options: DENY`. `CspConfig` gains `hstsMaxAgeSeconds`, `hstsIncludeSubDomains`, `hstsPreload`,
  `referrerPolicy` and `permissionsAllow`; the schema refuses values that would loosen the baseline.

### Patch Changes

- 038966e: Rule-gap B-1, B-2 and B-5 (stackra-230, owner D11). `base.jsonc` now has no warn level left: the `suspicious`
  category and `react/exhaustive-deps` are `error`, and every warning they raised (81) is fixed or carries a reasoned
  disable. `unicorn/no-array-sort` is on (a bare `x.sort();` statement passes; tests are off), with
  `no-promise-executor-return`, `unicorn/prefer-code-point`, `unicorn/prefer-structured-clone` and `unicorn/prefer-spread`.
  
  The packages listed change no API. toSorted and toReversed are ES2023 and the base lib is ES2022, so a TypeScript site
  that sorts or reverses an array it just built carries a reasoned disable; the Node-only `.mjs` tools use toSorted.
  Promise executors have block bodies; `String.fromCharCode` is `String.fromCodePoint`; byte-level `charCodeAt`, hashes
  and deliberate JSON round trips keep their form with a reason; typed-array `.slice()` copies are `new Uint8Array(x)`.
- 0a7eaf1: Lint: the rule-gap B-3 autofix sweep (stackra-231, owner D11). `@stackra/oxlint-config` turns on
  `unicorn/numeric-separators-style`, `unicorn/switch-case-braces`, `unicorn/prefer-string-replace-all` and
  `unicorn/catch-error-name` at `error`. `unicorn/number-literal-case` stays off: it wants uppercase hex digits and oxfmt
  prints them lowercase, so the two would fight.
  
  The packages listed change no API and no behaviour. Long numeric literals carry `_` separators, every `case` body is a
  block, `.replace(/x/g, ...)` is `.replaceAll(...)` (a plain string where the pattern was a plain string), and a caught
  error is named `error`, or `<name>Error` where an outer `error` is in scope. Log and error `cause` fields keep their key.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [ae3d280]
- Updated dependencies [2787c1e]
- Updated dependencies [a1fd4d6]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
- Updated dependencies [59ac846]
- Updated dependencies [150fa18]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
  - @stackra/config@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
