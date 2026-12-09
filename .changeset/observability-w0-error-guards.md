---
"@stackra/coding-standard": minor
"@stackra/errors": minor
"@stackra/cli": minor
"@stackra/repo-checks": minor
"@stackra/oxlint-config": minor
---

Guards first for errors and telemetry (ADR 0232 enforcement amendment of 2026-12-09, STA-3950). `@stackra/coding-standard` adds `stackra/no-raw-throw` (no thrown raw `Error`, `TypeError`, `RangeError` or string in runtime source) and `stackra/no-silent-catch` (no empty catch, no do-nothing `.catch` handler, unless a `// stackra-allow-silent-catch: <reason>` comment says why). `@stackra/errors` exports `BootError`, the one documented programmer error (`BootError.create(message, { cause })`). `stackra error-ratchet` (a step of `pnpm validate`) holds each member's existing sites to `tools/scripts/error-ratchet.baseline.yaml`, which may only shrink; `--write` lowers it. `@stackra/repo-checks` keeps telemetry vendor SDKs (`@sentry/*`, `pino`, `winston`, `dd-trace`, `@opentelemetry/sdk-*`, `posthog-*`) in their driver packages (`VENDOR_SDK_HOMES`) and the oxlint boundary preset refuses the vendor imports outside those homes. Gen's emitted code is now linted by a gen test over the golden fixtures, against a baseline that only shrinks.
