# @stackra/repo-checks

<!--
Stackra file contract:
Purpose: the package's reader guide: the repository checks `stackra check` runs, their phases and what is not here.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0282 (decision 3); ADR 0007; ADR 0022; ADR 0294; ADR 0403; ADR 0461.
-->

The repository checks every Stackra repo runs through `stackra check`, as typed functions over the git file list. They
were core-only scripts (`tools/scripts/validate-repository.mjs`, `doc-standard.mjs`, `catalogue-completeness.mjs` and
the tables of `structure.mjs`); they live here so a product gets them with `@stackra/cli` instead of copying them.
`pnpm validate` runs them through `stackra validate --repository` and `stackra doc-standard`.

**Tier:** `tier:lib` (`packages/developer/repo-checks`). One entry, `./node`. Depends on `yaml` and `typescript6` (the
TypeScript 6 compiler API the doc standard parses with).

## Phases

| Phase (`stackra check`) | Runner              | Checks                                                                                                             |
| ----------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `config`                | `configFindings`    | JSON vs JSONC vs YAML (`MUST_STAY_JSON`, `MUST_STAY_JSONC`; a starter overlay source under `starter/<profile>/` is held to its target's rule), YAML flow maps, `.stackra/*` ignored, an upgrade note per breaking `@stackra/*` release (`release-notes`, below) |
| `structure`             | `structureFindings` | test placement, workflow triggers, runway schemas and files, imports, Workers imports and driver closures, raw SQL reasons, Expo form factor, members' manifests and files, public id prefix uniqueness across apps and services, threat models (constitution SEC10) |
| `docs`                  | `docsFindings`      | contract headers, TSDoc on exports and members, no types in doc tags (ADR 0007)                                    |
| `layout` (`--repository`) | `layoutFindings`  | the root against the template `.agents/agents.yaml` names, else the stackra template (`LAYOUT_TEMPLATES`, `DEFAULT_LAYOUT_TEMPLATE`): the template's required entries (`LAYOUT_REQUIRED`: `README.md` and `AGENTS.md`, plus `.agents` and `docs` for the neutral template) and those package.json `stackra.layout.required` adds, no root `src/` or script folder, `apps/` and extras only when declared in package.json `stackra.layout.allow`, `tools/` with a README, no `figentra-flow` path and none with a name the repository lists in package.json `stackra.layout.banned`; and no `.gitmodules` submodule unless package.json `stackra.layout.submodules` names its path with the reason anyone can clone it, over an https or relative URL (`checkSubmodules`, `git clone --recursive` fetches every submodule) (ADR 0526, 0528, 0529) |
| `catalogues`            | `catalogueFindings` | lang catalogues complete per locale, ICU placeholders match `en` (ADR 0403)                                        |

Each runner takes a `RepoContext` (`readRepoContext(root)`: the root and its git file list, or, when git cannot list it, the files `walkRepoFiles`
finds honouring `.gitignore`) and returns `RawFinding`s
(`{ rule, dir, text }`, the text the old scripts printed). `toFinding(phase, raw)` locates one as a `Finding`
(`{ phase, tool, rule, path, line, column, message, severity, fixable, adr }`), the shape `stackra check --format json`
prints.

The single checks stay exported (`checkMember`, `checkMemberFiles`, `checkMemberMetadata` (the npm metadata, the
`stackra` field and its turbo tags of ADR 0453 decision 11, run in the Stackra repository only, with the built
`STACKRA_MANIFEST_SCHEMA` of `@stackra/skills`), `checkExports`, `checkService`,
`checkTestPlacement`, `checkWorkflowTriggers`, `checkJsonConfigs`, `checkRunwaySchemas`, `checkRunwayFiles`, `checkYamlFlowMaps`,
`checkImports`, `checkRawSql`, `checkSystemActorFallback`, `checkIosFormFactor`, `checkWindowSizing`, `checkDocFile`, `checkCatalogues`, `checkGitignore`, `checkRepositoryLayout`, `checkSubmodules` (with `submodulesOf`, the `.gitmodules` reader), `checkIgnoredGoldens` (a file under `__golden__` that git ignores), `checkAdrNumbers`, `checkReleaseNotes`), and so
do the structure tables (`CATEGORIES`, `ENTRIES`, `MODULE_GROUPS`, `APP_GROUPS`, `PACKAGE_FOLDERS`, `MEMBER_ROOT`,
`KIND_FOLDERS`, `BANNED_FOLDERS`, `TEST_TIERS`, …) and their lookups.

A product repository may group its members as the owner ruled on 2026-11-30 (STA-2936): a service inside a product
folder (`services/<product>/<name>`, keyed by its own folder in the root runway's placement, `serviceKeysOf`) and a
deployed platform integration under `packages/integrations/<platform>`, which `tierFor` makes `tier:app` and whose
`runway.yaml` is read as an app's. `runwayKindOf` accepts those two nested forms only at a member's root. A product's
own package names (`@acme/*`) are never held to the Stackra names (`checkMember` with `stackra: false`).

`checkMember` refuses any `@stackra-pro/*` dependency in every member, apps included (`PRO_SCOPE`): the Pro packages
live in figentra/stackra-pro (ADR 0461). It refuses HeroUI Pro (`PRO_DEPENDENCIES`) in every member too, apps
included: Stackra ships free HeroUI and its own components only (ADR 0469).

`checkWorkerImports` (rule `worker-imports`) and `checkWorkerDriverClosure` (rule `worker-driver-closure`) keep
Node-only code out of a Cloudflare Worker (ADR 0542, amendment of 2026-12-09, STA-3921). The first reads each
`src/worker/` file's own imports. The second reads every driver from the committed `stackra.manifest.json` files
through `workerDriverClosure`. That covers each driver gen's Workers wiring may load: a `.`, `./contracts` or
`./worker` driver, or a `./node` or `./server` driver that lists `worker` in `runtimes`. For each one it walks the
whole static import closure inside the workspace: relative imports, the member's `#...` imports and `@stackra/*`
packages through their `@stackra/source` export, with type-only imports left out. A driver fails when the closure
reaches a `node:` module outside `WORKER_NODE_BUILTINS` or a package of `WORKER_NODE_ONLY_PACKAGES`, and the finding
prints the import chain. `WORKER_NODE_BUILTINS` is the one `nodejs_compat` allow-list both rules read; adding a module
is a reviewed change there. `workerDriverClosure` returns a row for every driver (`WorkerDriverClosureRow`: port, key,
driver, class, entry, file, runtimes, `declared`, `worker`, `clean`, `violations` with their chains), and
`stackra validate --repository --json` reports the rows as `workerDrivers`.

`checkRawSql` (rule `raw-sql`, ADR 0160 decision 1, stackra-288) holds every raw SQL call in member source (not tests):
an `.execute(...)` with a literal statement, or a `raw(...)` imported from the ORM or `@stackra/database`, carries a
`// raw-sql: <why>` comment on its line, inside its statement, or in the comment lines directly above the statement.
`RAW_SQL_BASELINE` lists the calls that had no reason when the check landed, per file; it only goes down.

`checkSystemActorFallback` (rule `system-actor-fallback`, ADR 0495 amendment of 2026-12-09, STA-3981) refuses a platform
actor (`ActorKind.System`, or a `PLATFORM_ACTOR` / `SYSTEM_ACTOR` fallback) made in runtime package source
(`packages/runtime/*/src`, not tests or the `testing` entry): the policy gives a platform actor every permission and
`CallIsolation` gives it the tenant of the scope it is handed, so wire input that reaches one runs as the tenant's most
privileged actor. `SYSTEM_ACTOR_ALLOWED` lists the files reviewed to make one (a scheduler tick, a queue worker, the
relay reading its own rows), each with a line count and its reason; it only goes down.

`checkThreatModel` (rule `threat-model`, constitution SEC10, STA-316) checks a member's `docs/threat-model.md`: an
`ASVS level: L1|L2|L3` line (ADR 0207, amendment of 2026-11-26) and a `Reviewed: YYYY-MM-DD` line, then `## Assets`
(asset, where it lives, class), `## Trust boundaries` (a numbered list) and `## Threats and controls` (threat, control
today, open work), in that order, each with an entry; a class is `internal`, `confidential`, `pii` or `secret`, and a
threat whose control today is "None" names its issue. It runs wherever the file exists. In the Stackra repository
`needsThreatModel` requires one of every member under `THREAT_MODEL.prefixes` (`packages/security/`) and of each of
`THREAT_MODEL.members`, and `checkThreatModelIndex` (rule `threat-model-index`) requires the platform page
`THREAT_MODEL.page` to link each by its repository path.

`checkDevOnlyDefaults` (rule `dev-only-defaults`, ADR 0541 amendment of 2026-12-09, STA-3944) holds every config
schema in member source (not tests): a field whose zod default is `memory` or `ephemeral` is named in a
`refuseDevOnly(...)` call of `@stackra/config` in the same file, so a deployed environment refuses that value at boot,
or it is an entry of `DEV_ONLY_DEFAULTS_ALLOWED` (`<path>#<field>`, or `<path>#*`) with the reason the value is fine in a
deployment. `DEV_ONLY_DEFAULTS_BASELINE` lists the open gaps; it only goes down, and an entry whose field is refused is
itself a finding.

`checkLogRetention` (rule `log-retention`, ADR 0184 decision 5, amendment of 9 Dec 2026, STA-3956) holds every
runway file's `observability.logs` to `LOG_RETENTION`: at least 30 days searchable (`hotDays`) and 13 months archived
(`coldMonths`); a block left out takes infra-observability's defaults, which pass. A file that keeps less is an entry
of `LOG_RETENTION_ALLOWED` with its reason and follow-up issue, and an entry whose file meets the floor is itself a
finding, so the list only shrinks.

`releaseNoteFindings` (rule `release-notes`, ADR 0013 decision 5, STA-2835) holds every breaking `@stackra/*` release
from `RELEASE_NOTES_FLOOR` (0.30.0) on to a written upgrade note. `breakingReleases` reads the `@stackra/*`
`CHANGELOG.md` entries and the pending `.changeset/*.md` that carry a break mark (`RELEASE_BREAK_PATTERN`: "breaking"
but not "non-breaking", `Upgrade:`, `Bump step`, `After upgrading`, `Before taking this version`, `on its bump`); a
pending one names the version the largest pending bump releases. `checkReleaseNotes` wants the release line's page
(`releaseNotePath`: `apps/docs/src/docs/customers/upgrading/0-<minor>.mdx`, or `<major>.mdx` from 1.0.0) with the
`RELEASE_NOTE_SECTIONS` as `##` headings, and a breaking patch named by its version. A product repository has no
`@stackra/*` changelog, so the rule reports nothing there.

`checkIsolationTier` (rule `isolation-tier`, ADR 0239 decision 1) fails a test that imports `assertRowSecurity` or
`tenantIsolationOptions` from `@stackra/database/testing` or `@stackra/tenancy/testing` unless it is a `.int.test.ts`.
PGlite, the memory database driver and the container superuser bypass row-level security, so a unit-tier isolation
assertion passes whatever the policies say.

## Spec checks (retired)

The spec checks (`specFindings` and its `spec*` pieces) left with the spec gate (owner's ruling of 2026-12-04): Figentra
Flow and the spec gate are retired, and the rule "no code without an answered questionnaire and a plan" stays written,
with no check. `SPEC_PATTERN` stays: it is the test-placement rule that refuses a `.spec.` file name.

## Not here yet

- The new checks the 2026-10-27 coverage audit lists (`kind-path`, `folder-shape`, `banned-folders`, `imports-map`,
  `member-root`, `adr-lint`, `changeset-required`, …): each lands as a function here with its phase.
- The structure checks still carry core's naming (`@figentra/<app>`, `@stackra/<package>`) and core paths (the runway
  member, the docs app); a product that runs the `structure` phase today gets core's rules.
