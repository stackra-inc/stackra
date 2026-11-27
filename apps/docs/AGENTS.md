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

## Rules that fail the build

- gen's refusals (`docs_source_misplaced`, `docs_page_unlisted`, `docs_page_missing`, `docs_asset_unreferenced`, …);
  `pnpm build` (React Router's prerender) fails on a page that does not render; `pnpm lint` builds the site the same
  way.
- Versions only from catalogs; `turbo.jsonc` extends `//` with one tier tag.

## Tasks

`pnpm dev`, `build`, `lint`, `format`, `test` (the `scripts/` tests), `clean`.

## PII

| Data | Where | Notes                                         |
| ---- | ----- | --------------------------------------------- |
| None | —     | The docs site handles no personal data today. |

Revisit when pages embed analytics, forms or user-submitted content.
