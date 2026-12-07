<!-- Purpose: agent rules for @figentra/docs: where pages, ADRs, config and scripts go, the generated system and architecture maps, and the tasks. Boundary: member rules only. Runtime: docs. Governing contract: ADR 0002, ADR 0452. -->

# @figentra/docs

<!--
Stackra file contract:
Purpose: the agent notes of @figentra/docs: the docs layout, its checks, the system map and the personal data it holds.
Boundary: this member only; the project rules are in the root AGENTS.md.
Runtime: none
Governing contract: ADR 0002 (2026-10-27 amendment); ADR 0452; root AGENTS.md; stackra-177; STA-1373; STA-1575; STA-2847; STA-2865; STA-3392;
                    launch checklist item A29 (the maintainers' pages out of the site).
-->

Fumadocs documentation site (ADR 0514): gen writes it into `.stackra/site/`, React Router prerenders it, and the
`stackra-docs` Cloudflare Worker serves it at docs.stackra.figentra.com. Tier tag `tier:app`.

## Where code goes

- Pages in `src/docs/` (ADRs in `src/docs/adr/`, served at `/adr/<file>`), images, logos and the brand kit in
  `src/assets/`, snippets in `src/snippets/`, the site configuration in `src/config/docs.config.ts` (a `DocsConfig`
  subclass from `@stackra/gen`). Member files (`README.md`, `AGENTS.md`, `package.json`, `stackra.config.ts`,
  `tsconfig.json`) and scripts (`scripts/`) stay outside `src/`.
- The Worker's one script, `worker/main.ts`, only answers `/-/version` (the running version id, for the deploy smoke's
  proof, ADR 0536); everything else is the static site. Its tests sit in `worker/__tests__/`.
- `src/docs/customers/` is the buyer-facing tab: plain, accurate, no invented promise. A term the owner has not
  decided (support levels, EOL dates, how to buy) stays a marked placeholder (`Owner to supply (STA-n)`).
  `customers/packages.mdx` is generated from every published package's `package.json` (`stackra.summary`,
  `exports`, `bin`) by `scripts/package-index/write-package-index.ts`: never edit it; after adding, renaming or
  changing a package run `node apps/docs/scripts/package-index/write-package-index.ts` and commit the page (the docs
  test fails while it is stale). The customer pages never name the current version, a
  dated status or the old `github.com/figentra/stackra` path; they say how to read the version from the registry
  (`scripts/customer-pages/check-release-facts.ts`, run by the docs test, names a line that does). `/licensing`
  redirects to `customers/install` (the registry points `npm login` there).
- `customers/free-and-pro.mdx` compares the free and Pro scopes (ADR 0461). The docs test fails when it names a
  `@stackra/*` package this repository does not publish, a `@stackra-pro/*` package off `PRO_PACKAGES`, or leaves one
  out (`scripts/free-and-pro/`, one declaration per file). `PRO_PACKAGES` changes only with an ADR that changes the Pro
  line, in the same pull request; run `node apps/docs/scripts/free-and-pro/check-free-and-pro.ts` after renaming a
  package the page names.
- Only pages a customer or a contributor needs are published. The maintainers' runbooks, the roadmap and the agent
  setup live in the repository's `docs/internal/` (outside `src/`, so gen never reads them; launch checklist A29). A
  page that moves there gets a redirect from its old path to its file on GitHub in `redirects`, and published pages
  link that file, never the old path. `scripts/audience/` checks this, and that no published page outside the ADRs
  names a private code name.
- Never write the site, `llms.txt` or the API reference: gen writes them into `.stackra/site/`, which is never edited
  or committed. Moved paths go in `redirects` of `src/config/docs.config.ts`.
- A new page is an `.mdx` under `src/docs/` plus an entry in a group of `src/config/docs.config.ts`; a new ADR needs no
  entry (the `{ folder: "adr" }` group lists it). Every media file in `src/assets` is referenced by a page (the brand
  kit by `src/docs/brand.mdx`).

## Task guides (`scripts/guides/`)

- The "Build an app" pages (`src/docs/build-an-app/<page>.mdx`) teach a real task on Stackra. Their code is never
  written in the page: each `ts` block is a run of lines of an example file under `scripts/guides/<page>/` (a block
  titled with a path must come from a file of that name) or a whole `// #region` of a test, and each `sql` block a run
  of what the page's migrations compile to. `scripts/guides/__tests__/guide-blocks.test.ts` fails when one drifts.
- Each guide's examples run in `scripts/guides/<page>/__tests__/` on the `memory` database (PGlite, from the compiled
  migrations: `support/connect-guide-database.ts`) and the other `memory` drivers. `__tests__/*.entities.ts` stands in
  for what `stackra gen` writes in an app (entity metadata, partners, bucket keys); keep it in gen's shape.
- A tenancy proof runs as the service role (`support/as-service-role.ts`): the PGlite session user is a superuser,
  which row-level security never restricts.
- The second set (sign-in and permissions, events and jobs, notifications, settings and flags, observability;
  STA-2852) needs no database: its tests run the real action pipeline, testing app, OTLP drivers and `createApp`
  over memory drivers and a stubbed `fetch`. Each `__tests__/*.wiring.ts`, `*.access.ts`, `*.schemas.ts` and
  `*.settings-keys.ts` stands in for gen's output, and `i18n.ts`, `queues.ts` and `flags.ts` beside the examples for
  `#stackra/i18n`, `#stackra/queues` and `#stackra/flags`; keep them in gen's shape. A secret in a test is a fixed
  dummy passed through `MemorySecretStoreDriver`, never a real value.
- Typecheck the examples with `pnpm exec tsc --noEmit -p tsconfig.json` and read the `scripts/` lines: under this
  member's `node` preset (no DOM lib, no JSX, erasable syntax only) the sources of `@stackra/app`, `@stackra/identity`,
  `@stackra/clients`, `@stackra/notifications` and `@stackra/tenancy/react` report errors their own presets do not
  (STA-2852).
- Change an example, run `pnpm test`, then copy the changed lines into the page. A new page needs its folder, its
  schema in the drift test's `SCHEMAS`, and an entry in the "Build an app" group of `src/config/docs.config.ts`.

## System map (`scripts/system-map/`)

- `render-system-map.ts` (pure) and `write-system-map.ts` (node) turn the merged `SystemGraph` of `@stackra/gen` into
  `index.mdx`, `flows/*.mdx` and `services/<repo>/<member>.mdx` under `src/docs/system-map/`. Those pages are
  generated: never edit them and never list services or flows by hand; change the code or the repo's
  `stackra.flows.json` and run the writer again.
- Read the graph only through `@stackra/gen`'s exported types (`SystemGraph`, `GraphNode`, `GraphFlow`, `GraphEdge`).
- Tests sit in `scripts/system-map/__tests__/`. The console renderer is later work (OS console).

## Customer package index and release facts (`scripts/package-index/`, `scripts/customer-pages/`)

- `render-package-index.ts` (pure) renders the page; `write-package-index.ts` (node) collects the published packages
  (`"private": false`), writes `src/docs/customers/packages.mdx` and, with `--check`, exits 1 when it is stale. Tables
  are padded as oxfmt pads them, so the written page passes `format:check` unchanged.
- `stale-release-claims.ts` (pure) and `check-release-facts.ts` (node) refuse stale release phrases on the customer
  pages. One declaration per file (ADR 0305): the records, paths and constants have their
  own files. Tests sit in each folder's `__tests__/`; `turbo.jsonc` adds the packages' `package.json` files to the
  `test` inputs.

## Audience (`scripts/audience/`)

- `audience-findings.ts` (pure) checks the split between the site and `docs/internal/`: no maintainers' page published
  again, a redirect for each old path, no published link to an old path, and no private code name outside the ADRs (it
  holds the code names' SHA-256, never the names). Its test reads the real pages and the DocsConfig.

## Architecture map (`scripts/architecture-map/`)

- `stackra architecture-map` (a command of @stackra/cli) generates `architecture-map.yaml` (an archify architecture candidate) from the members'
  `stackra` field, `turbo.jsonc` tags and the root `stackra.graph.json`, and renders `src/assets/architecture-map.html`
  with `.agents/skills/archify`. Both files are generated: never edit them; run
  `stackra architecture-map` from the root and commit both.
- `pnpm validate` fails when the committed candidate drifts. Tests are in `@stackra/cli`
  (`src/node/architecture-map/functions/__tests__/architecture-map.test.ts`, vitest, run by its `test` task).
- The map draws; it never decides. A rule goes in validate, oxlint, turbo boundaries or gen, not in the generator.

## Error-code reference (`scripts/error-codes/`)

- `src/docs/customers/error-codes.mdx` lists every code gen, `stackra check` and Runway can print, one table row each
  (code in backticks, cause, fix) under its tool's `## ` section (Gen, Check, Runway).
  `scripts/error-codes/__tests__/error-codes.test.ts` reads the codes from the tools' source (`emitted-codes.ts`, the
  TypeScript 6 compiler API) and fails when a code has no row, a row names a code no tool prints, a row lacks a cause
  or a fix, or `customers/troubleshooting.mdx` names a code the reference does not list.
- A new gen refusal, repository check rule, check phase rule, runway issue code or runway error class adds its row in
  the same change. A code the extractor cannot follow to a literal fails the test: write it as a literal, or, for a
  rule passed through from another tool, add it to `PASSED_THROUGH_RULES` and explain it on the page.
- The page is the one error-code catalogue (STA-2891): `pnpm error-codes:write` copies its rows (code, tool, group, the
  group heading's site id, cause, fix) into `@stackra/gen`'s `ERROR_CODES`, which `stackra explain`, the `docs:`
  line of every gen finding and the local MCP's `explain` tool read. After changing a row, run it and commit both;
  `scripts/error-codes/__tests__/catalogue.test.ts` fails when the copy and the page differ. Keep the page's headings
  plain words: the copy's links use the site's heading ids.

## Accessibility suite (`e2e/`, `scripts/serve-site/`)

- `e2e/__tests__/a11y.e2e.test.ts` runs axe (`@stackra/testing/e2e`) over a sample of English and Arabic pages in light
  and dark, and checks `lang` and `dir` on `<html>` (STA-3392). Add a page kind to its `PAGES` list when you add one.
- It reads the built site through `scripts/serve-site/serve-site.ts`, which answers paths as the Worker's assets layer
  does (`resolve-site-path.ts`, tested in `scripts/serve-site/__tests__/`). `turbo run test:e2e --filter=@figentra/docs`
  builds first; `a11y-docs.yml` runs it in CI (advisory, [CI runbook](../../docs/internal/runbooks/ci.mdx)).

## Runbook checks (`scripts/runbooks/`)

- Runbooks are public: generic steps only (ADR 0185 decision 4). An account id, a host address, a phone number, an
  e-mail address, a rota or a person's name goes in the environment's private runbook in the stacks repository.
  `find-environment-details.ts` (pure) finds the first four; `__tests__/runbooks.test.ts` runs it over every page in
  `src/docs/runbooks/`. Never add a page to `KNOWN_ENVIRONMENT_SPECIFIC` to get past it; that list only shrinks.
- The incident response, on-call, postmortem and disaster-recovery runbooks must state the numbers of ADRs 0170, 0185
  and 0186 (`OPERATIONS_RUNBOOKS` in the test). When an ADR changes a number, change the page and the test together.

## Rules that fail the build

- gen's refusals (`docs_source_misplaced`, `docs_page_unlisted`, `docs_page_missing`, `docs_asset_unreferenced`, …);
  `pnpm build` (React Router's prerender) fails on a page that does not render; `pnpm lint` builds the site the same
  way.
- Versions only from catalogs; `turbo.jsonc` extends `//` with one tier tag.

## Tasks

`pnpm dev`, `build`, `lint`, `format`, `test` (the `scripts/` tests: the system map and the task guides), `test:e2e` (the accessibility suite, after `build`), `clean`.

## PII

| Data | Where | Notes                                         |
| ---- | ----- | --------------------------------------------- |
| None | —     | The docs site handles no personal data today. |

Revisit when pages embed analytics, forms or user-submitted content.
