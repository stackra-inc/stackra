<!-- Purpose: agent rules for @figentra/docs: where pages, ADRs, config and scripts go, the generated system and architecture maps, and the tasks. Boundary: member rules only. Runtime: docs. Governing contract: ADR 0002, ADR 0452. -->

# @figentra/docs

<!--
Stackra file contract:
Purpose: the agent notes of @figentra/docs: the docs layout, its checks, the system map and the personal data it holds.
Boundary: this member only; the project rules are in the root AGENTS.md.
Runtime: none
Governing contract: ADR 0002 (2026-10-27 amendment); ADR 0452; root AGENTS.md; stackra-177; STA-1373; STA-1575.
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
  `customers/packages.mdx` is a snapshot of every package's `package.json` (`stackra.summary`, `exports`): update its
  row when a package is added, renamed or gains an entry. `/licensing` redirects to `customers/install` (the registry
  points `npm login` there).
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

## Architecture map (`scripts/architecture-map/`)

- `stackra architecture-map` (a command of @stackra/cli) generates `architecture-map.yaml` (an archify architecture candidate) from the members'
  `stackra` field, `turbo.jsonc` tags and the root `stackra.graph.json`, and renders `src/assets/architecture-map.html`
  with `.agents/skills/archify`. Both files are generated: never edit them; run
  `stackra architecture-map` from the root and commit both.
- `pnpm validate` fails when the committed candidate drifts. Tests are in `@stackra/cli`
  (`src/node/architecture-map/functions/__tests__/architecture-map.test.ts`, vitest, run by its `test` task).
- The map draws; it never decides. A rule goes in validate, oxlint, turbo boundaries or gen, not in the generator.

## Rules that fail the build

- gen's refusals (`docs_source_misplaced`, `docs_page_unlisted`, `docs_page_missing`, `docs_asset_unreferenced`, …);
  `pnpm build` (React Router's prerender) fails on a page that does not render; `pnpm lint` builds the site the same
  way.
- Versions only from catalogs; `turbo.jsonc` extends `//` with one tier tag.

## Tasks

`pnpm dev`, `build`, `lint`, `format`, `test` (the `scripts/` tests: the system map and the task guides), `clean`.

## PII

| Data | Where | Notes                                         |
| ---- | ----- | --------------------------------------------- |
| None | —     | The docs site handles no personal data today. |

Revisit when pages embed analytics, forms or user-submitted content.
