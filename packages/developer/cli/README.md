# @stackra/cli

<!--
Stackra file contract:
Purpose: the package's reader guide: the `stackra` binary, its commands (gen's two passes included) and what is not
         here.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0083; ADR 0282 decision 3; ADR 0294; ADR 0260; ADR 0349 (member names); ADR 0453 (add,
                    publish); ADR 0515 (create); amendment 2026-12-04 item A45 (the front door); STA-2883
                    (native commands: asking, help, --json); STA-2872 (the front door fits the workspace); STA-3462
                    (the table and the exit codes match the code of 0.34.0); STA-3917 (the slim CLI: dependencies).
-->

The `stackra` binary (ADR 0083, ADR 0282 decision 3). It runs gen, runs each member's tools against the configs gen
writes, lists what a committed manifest locks, and wires the local developer MCP. Every command is a
`@stackra/console` command class (ADR 0506): its arguments and options are declared fields, so `--help` explains each
one, a terminal is asked for what the line left out, and `--json` writes one document. No command is left on the
console's passthrough (ADR 0500 decision 7); `stackra runway` mounts Runway's own console by design.

**Tier:** `tier:lib` (`packages/developer/cli`). No code entry: the package ships the `bin` only, and its `exports` map
holds `./package.json` alone, so `import "@stackra/cli"` is refused by Node and by bundlers.

**Dependencies (the slim CLI, STA-3917).** The CLI depends on the developer packages (`@stackra/gen`, `@stackra/console`,
`@stackra/runway`, `@stackra/mcp`, `@stackra/skills`, `@stackra/agents`, `@stackra/repo-checks`), the foundation
packages (`@stackra/contracts`, `@stackra/config`, `@stackra/validation`, `@stackra/support`), Vite, `yaml` and
`cross-spawn`. It installs no runtime package: not `@stackra/app` and nothing under `packages/runtime`. A command that
needs one at run time loads the member's own copy (`stackra db migrate` loads the member's `@stackra/database/node`),
and `stackra dev` and `stackra dev token` sign dev tokens with the CLI's own copy of the dev issuer, which a test holds
equal to `@stackra/app`'s. A CLI test counts the production closure from `pnpm-lock.yaml` and fails on a runtime
package or more than `CLI_INSTALL_BUDGET.packages` packages (ADR 0282, amendment of 2026-12-09).

## Commands

| Command                                                   | Does                                                                                                                                      |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `stackra create <directory>` | a new app in an empty folder from `@stackra/starter`: install, gen, type-check, test, first commit (below) |
| `stackra upgrade [--to <v>] [--dry-run]`                  | move every `@stackra/*` and `@stackra-pro/*` pin to the latest release (or `--to`), reinstall, run gen, print the upgrade notes in between (below) |
| `stackra upgrade-notes [--from <v>] [--to <v>]`           | print the upgrade notes between two versions: from the oldest pin to the latest release by default (below) |
| `stackra new <kind> <name>`                               | a v3 `package` (`--category`), `service` (`--area`) or `seed-pack`; `--scope`, `--over`                                                   |
| `stackra new <tooling\|app:*> <name>`                     | a template kind, from the templates the CLI ships (`--description`, `--summary`; an app's `--targets web,pwa,desktop`, ADR 0249); `--dry-run` writes nothing for any kind |
| `stackra new <module\|model\|migration\|action\|query> <name>` | a piece of a feature inside a service (`--module`, `--model`, `--fields`, `--prefix`, `--global`, `--table`, `--collection`, `--member`, `--dry-run`) |
| `stackra create <folder>`                                 | a new app from the starter: nine questions (each a flag; `--yes` or no terminal takes every default), then write, install, gen, check, first commit; `--profile minimal\|internal\|full`, `--starter`, `--tarballs`, `--no-doctor`, `--no-install`, `--no-check`, `--no-git` (ADR 0515) |
| `stackra gen [--check] [--manifests] [--backend <b>]`     | gen-core on the member or every workspace member: manifests first, then the rest; a warning prints and exits 0, a refusal exits 1         |
| `stackra create <dir> --target workers`                   | a new app from the starter; `--target workers` sends its deployed services to Cloudflare Workers (`hosting: cloudflare`, the Workers drivers, a generated service member per service; ADR 0542) |
| `stackra create <dir> --surfaces console,admin,mobile`    | a new app with the surfaces it ships: their root runway entries (`surfaces.console`, `surfaces.admin` on `stackra/console@0`, `mobile.app` on `stackra/mobile@0`) and the console line package; `none` for none; without a terminal and the flag, the profile's own (STA-3662) |
| `stackra runway workers:export --env <e> [--member <m>]`  | gen's Workers build of each generated service member and the id-free build config `stackra build` and the `worker` tier start from (ADR 0542) |
| `stackra test --tier worker`                              | the member's `.worker.test.ts` files on real workerd through Miniflare (`.stackra/vitest.worker.config.ts`, ADR 0542)                     |
| `stackra gen --adopt-existing-migrations`                 | once, when upgrading a 0.33 app: each service with no migration lock locks its own applied migrations (`grandfathered` when banned)       |
| `stackra <member command> [args] [--flags]` | a service's or app's own console command (`db:status`, `orders:sync`) by its name, flags as typed, in the member that declares it; several: the one you stand in, else it asks (no terminal: exit 2 naming them); it runs in the member's folder; the console's list (`stackra -n`) shows them under each member, `stackra console <member>` one member's; a `stackra` command keeps its name |
| `stackra console <member> [command] [args] [-- <flags>]` | one member's console by name (folder, package name or path): its commands and those of its hosted packages; runs in the member's folder when you stand outside it (behaviour change: a relative path typed at the root resolves inside the member; pass an absolute path to keep the old meaning) |
| `stackra dev [--target <t>] [--verbose]`                  | gen, then serve: Vite (web, PWA), Expo (iOS, Android), Wrangler, the service runtime, Mintlify                                            |
| `stackra dev --surface <surface>`                         | a product surface in its real shell (published or `--os` checkout), Vite with hot reload                                                  |
| `stackra dev --mobile <app> --os <c>`                     | a product mobile app from its template line, Release build on the iOS simulator (`--device`)                                              |
| `stackra dev --product --os <c> [--tunnel]`               | every surface and mobile app of the root runway at once; `--tunnel` runs this machine's Cloudflare Tunnel beside it                       |
| `stackra dev token`                                       | a dev access token that services under `stackra dev` accept, never deployed ones, acting in the workspace's dev tenant by default (`--user`, `--realm`, `--scope` with `--scope-id`, `--platform` for no scope, `--role`, `--permission`, `--ttl` 1 to 86400 s) |
| `stackra dev secrets init`                                | write a random dev value for each secret the running members declare to `.stackra/dev-secrets.json`; `--rotate` makes new ones, `--from <file>` copies matching names |
| `stackra build [--target <t>]`                            | gen, then build: tsdown (package), Vite (web), `expo export` (native), Wrangler dry run                                                   |
| `stackra build --product [--dry-run]`                     | a product's surface bundles and mobile EAS builds, and `dist/product/build.json`                                                          |
| `stackra deploy --product --env <e>`                      | publish a built product: bundles and host rows to the edge, mobile builds to the stores                                                   |
| `stackra mobile onboard [--app <key>]`                    | take a product's mobile app from nothing to store-ready (ADR 0482); `--check`, `--live` in CI                                             |
| `stackra preview serve --surface <s>`                     | serve a built surface on 127.0.0.1 as the edge would, with an `--api` proxy (STA-1676); `--port`, `--api-prefix`, `--region`              |
| `stackra smoke --env <e> [--only <targets>]`              | after a preview deploy: Playwright on each web surface, Maestro on the given mobile builds; exit 1 blocks promotion (STA-265)             |
| `stackra prod-watch <run\|units> --env <e>`              | the read-only production watch of `observability.prodWatch` (STA-3695): `run` once now (`stackra deploy` runs it after each deploy), `units` prints its systemd timer and cron line |
| `stackra promote --to <e> [--from <e>] [--sha <sha>]`     | ship what `--from` (default staging) runs to `--to` through runway's providers; an approval is proved by the job's OIDC token (`--approved` is ignored) |
| `stackra start`                                           | gen, then `vite preview` of an app's web build                                                                                            |
| `stackra typecheck`                                       | gen, then `tsc --noEmit`                                                                                                                  |
| `stackra test [--tier unit\|int\|contract\|e2e\|wiring] [--coverage]` | at the root, that tier in every member through turbo; in a member, gen, then vitest (unit, or integration and contract through `.stackra/vitest.int.config.ts` and `.stackra/vitest.contract.config.ts`), Playwright (web and desktop e2e) or Maestro (native e2e); `--coverage` measures the unit tier against the member's floor (ADR 0182); `wiring` runs a service's generated wiring suite inside the engine's test run |
| `stackra lint`                                            | `oxlint .`                                                                                                                                |
| `stackra check [flags]`                                   | the quality gate: every check phase in order at the workspace root (see below)                                                            |
| `stackra validate`                                        | `check --only config,structure,docs,catalogues`                                                                                      |
| `stackra validate --repository`                           | the repository-shape gate of `pnpm validate`: repo checks, cycles, native deps, ratchets, map, Python, session settings, test rules       |
| `stackra verify`                                          | `check --with-tests`                                                                                                                      |
| `stackra code:check` / `code:fix`                         | `check --only format,lint` (`code:fix` adds `--fix`)                                                                                      |
| `stackra seed-pack <product>`                             | check `seed-pack:<product>` (`--check`) or seed one `--profile` without touching tenants; `--allow-production` to seed production         |
| `stackra settings:diff <pack.yaml>`                       | what a settings pack would change at a scope node (`--scope-id`, `--scope-path`)                                                          |
| `stackra settings:apply <pack.yaml>`                      | apply a settings pack to a sandbox node as revisions (`--author`, `--reason`)                                                             |
| `stackra search:reindex [Model]`                          | queue a resumable search reindex job (`--scope-id`/`--scope-path`, `--since`, `--semantic`)                                               |
| `stackra search:status`                                   | each search index's state, document count and rebuild progress                                                                            |
| `stackra ops bootstrap-operator`                          | give an environment's first operator a role, once, through its API (`--email`, `--dry-run`)                                               |
| `stackra ls [section]`                                    | the identities a committed `stackra.manifest.json` locks (actions, events, permissions…)                                                  |
| `stackra db migrate [--env <e>]`                          | apply the member's pending migrations in order (the release step)                                                                         |
| `stackra db rollback [--env <e>]`                         | revert the last migration batch; dev, preview and test databases only                                                                     |
| `stackra db seed [--profile <p>]`                         | run the member's seeders of a profile, `minimal` first, skipping unchanged ones; `--module`, `--again`, `--env`, `--allow-production`      |
| `stackra db diff [--json]`                                | compare the member's models with the schema its migrations build (below)                                                                  |
| `stackra mcp`                                             | the local developer MCP over stdio; its tools run these commands in-process                                                               |
| `stackra mcp sync`                                        | render `.mcp.json` from `.mcp.yaml` (the template's `prepare`)                                                                            |
| `stackra mcp exec [--env NAME] --`                        | start an MCP server with the named secrets in its environment, decrypted by `sops exec-env`; never on its argv (STA-1617)                 |
| `stackra agents setup --target <tool>`                    | set the project up for claude-code, opencode, cursor or codex and write its agent files; never asks (see below)                           |
| `stackra agents sync`                                     | write the project's generated agent files (`.mcp.json`)                                                                                   |
| `stackra agents check`                                    | fail when `.mcp.json` drifted from `.mcp.yaml`                                                                                            |
| `stackra add <kind> <name>[@version]`                     | install a registry skill, agent, MCP server, plugin or package (see below)                                                                |
| `stackra publish [--dry-run]`                             | check the member's `stackra.kind` and name, then `pnpm publish` to the Stackra registry                                                   |
| `stackra testbed <verb>`                                  | the shared test boxes: `run`, `status`, `unlock`, `ip`, `ssh`, `sync`, `scale`, `image` (below)                                           |
| `stackra consumer-gate --core --checkout --product --out` | run a consumer product's services against a core tree: link or pack core, gen, typecheck, test; summaries under `--out` (below)           |
| `stackra engine fetch`                                    | download and verify the pinned engine into the user cache, for offline work (below)                                                      |
| `stackra doctor [--fix] [--quick]`                        | fresh-machine checklist (`--fix` offers each fix and runs it after a yes; `--quick` only what `stackra dev` needs): supported system (WSL 2 on Windows), toolchain (without mise, Node and pnpm against the root `engines` and `packageManager`: a warning when they meet them), install, CLIs, agent sync, sops with its Google login, Stackra scopes mapped; finds tools without `which` |
| `stackra explain <code>`                                  | what a code gen, check or Runway printed means: cause, fix, docs link; the MCP `explain` tool                                                                                                                                                                                 |
| `stackra eas-preflight check\|record`                     | before a local EAS build: clean tree, deployed sha, free disk (`--platform`, `--deployed-sha`); `record` logs the build id (`--build-id`, `--rollout-id`, `--profile`); a missing step exits 2 |
| `stackra structure [--write-docs]`                        | print or write the generated repository structure standards page                                                                          |
| `stackra architecture-map [--check]`                      | write the docs architecture map (archify), or fail when it drifted                                                                        |
| `stackra doc-standard`                                    | contract headers and TSDoc of every source file (ADR 0007)                                                                                |
| `stackra catalogue-completeness`                          | every lang catalogue has English's keys and placeholders (ADR 0403)                                                                       |
| `stackra cycles`                                          | fail on any workspace package cycle, printing its path                                                                                    |
| `stackra contract [--base <ref>] [--oasdiff <path>]`      | fail on a breaking change to any member's HTTP contract since the merge base with `--base` (`origin/main`): `oasdiff breaking` on each manifest's OpenAPI projection; `--today YYYY-MM-DD` must be a real date |
| `stackra app-native-deps`                                 | fail when an Expo app lacks a native library its dependency closure needs                                                                 |
| `stackra duplicate-exports`                               | fail when one exported name is declared in two packages                                                                                   |
| `stackra any-ratchet`                                     | fail when a package has more `no-explicit-any` disables than its baseline                                                                 |
| `stackra duplication [--update]`                          | jscpd ratchet over each member's `src/` against `tools/scripts/duplication-baseline.yaml`                                                 |
| `stackra skill-licences`                                  | every agent skill and enabled plugin carries an allowed licence                                                                           |
| `stackra console <member> [command]`                      | run a member's console: its commands and those of its hosted packages (the member's flags go after `--`)                                  |
| `stackra audit verify <bundle.jsonl> [--key <keys.json>]` | check an audit proof bundle offline: hash chain and signed checkpoints; without `--key` the bundle's own keys are used and the row warns   |
| `stackra constitution [--check]`                          | write `.agents/constitution.md` from the docs laws, or fail when it drifted                                                               |
| `stackra row-security-declarations`                       | list every row-security and system-access declaration with its reason; fail on one without a reason or not reviewed                       |

`stackra consumer-gate` (ADR 0500, STA-1813) is the product gate on every core train. Build core first (it never
writes the core tree; exit 2 names the build command if `packages/*/*/dist` is missing). It copies a pinned product
checkout into `<out>/work/<product>@<pin>`, drops its lockfile and points every `@stackra/*` package at `--core`:
`--mode link` (default) with `link:` rows, or `--mode pack` with `file:` rows to tarballs of every publishable core
package packed under `<out>/tarballs`, as a registry install would see them. It overlays the manifests of services the
product does not hold (`--overlays <dir>`), then installs, (pack mode) runs the `leak` check, builds, runs
`stackra gen` (and records gen drift in `gen-drift-<product>@<pin>.txt`), typecheck, lint, build, test, `test:int`,
and the repo-own `format`, `spell` and `validate` with the product's own workspace and lockfile (overlay-only services
moved aside). `leak` fails when an installed `@stackra/*` file resolves into the core tree, or an `exports` entry
under the `@stackra/source` condition names a `./src/` file the tarball lacks; it is never allow-listed. It writes
`summary-<product>@<pin>.json` and `.md` (with an environment record: core commit, product ref, mode, node, pnpm,
both lockfile hashes, gen version, overlay hashes and a `reproduce` command) and a log per step. It reads the
repository's `tools/consumer-gate/matrix.yaml` (products, a `ref` or a `pins` commit per service and the `pinned` date,
services, overlays; the summary flags a pin older than 14 days or undated as stale) and `allow.yaml`
(excused failures: a `class` of `product`, `flaky`, `environment` or `known-core`, an STA issue and an expiry of at
most 30 days each; a `security`, `tenant-isolation`, `data-integrity` or `leak` class, or none, is refused with exit
2). `--matrix` and `--allow` override the paths. Services pinned to different commits are gated one pin at a time with
`--services`. `--steps`, `--dry-run` and `--today` narrow or fake a run. Exit 0 green, 1 red, 2 setup or usage error.
It never fetches: the caller clones the product at its pin; `--product <name> --pin` prints `<repo> <ref>` for that
and runs nothing. A `kind: scaffold` entry (pack mode only) is an app made the way a user makes one: `--checkout` is the
starter template at its pin, the core tree's own built CLI runs `stackra create <work> --starter <checkout> --tarballs
<out>/tarballs` (files only), then `stackra new service <service> --area app --data`, and the matrix `fixture` folder
is copied into that service; `scaffold/create` and `scaffold/service` are steps of the summary (a failed one skips the
rest and is never allow-listed), and the repo-own steps run in the app itself. `.github/workflows/consumer-gate.yml`
runs the scaffold on the version packages pull request, on a `consumer-gate` label, on pushes to main and by dispatch.

`stackra testbed` (ADR 0484) replaces the Mac script `ci-box`; it starts `aws`, `ssh`, `rsync` and `gh` without a shell
and never prints or passes a secret value. Defaults: AWS profile `figentra`, regions eu-west-1, eu-west-2,
eu-central-1 and us-east-1 in that order (`STACKRA_TESTBED_REGIONS` or `--regions` to change), key
`~/.ssh/stackra-testbed.pem`, user `ubuntu`; override with `STACKRA_TESTBED_AWS_PROFILE`, `STACKRA_TESTBED_REGION`,
`STACKRA_TESTBED_SSH_KEY` or `--profile`, `--region`, `--key`. `--ssh-direct` reaches a box over SSH directly
instead of through SSM.

- `run "<session> <what>" <dir> "<cmd>"` claims a free slot (heavy for `encore test`, `playwright`, `e2e`, `act `,
  `build`; else light), rsyncs `<dir>` into the box's job directory and runs the command there under the slot's lock.
  The job runs detached on the box and the CLI follows its log: when the SSH-over-SSM connection drops, the job keeps
  running and the CLI reattaches (three tries, 10 s apart) and exits with the job's code; Ctrl-C stops the job.
  A command naming `ci-box` or `stackra testbed` is refused (exit 2). With every slot busy it prints "every box busy,
  waiting", polls every 20 s and, after 2 minutes, raises the group's desired count by one. `--no-wait` exits 75 when
  no box is healthy; `--on-demand` runs any command in the heavy slot, which is never spot; `--postgres` starts a throwaway Postgres beside the job and sets
  `TESTBED_POSTGRES_HOST`; `--preset verify|e2e|integration --ref <ref>` dispatches `testbed-fallback.yml` instead. A job
  never runs on the Mac.
- `status`, `unlock [--box N|id] [--slot heavy|light]`, `ip`, `ssh [--box] [cmd]`, `sync [--box] <dir>`; box numbers
  are by launch time.
- `scale [--slot heavy|light]` prints the groups' counts, or raises one by one; `image` prints the AMI id and its age
  from SSM `/imagebuilder/stackra-testbed/ami`.

At the workspace root (a folder with `pnpm-workspace.yaml`), `dev`, `build`, `start`, `typecheck`, `test` and `lint`
run `turbo run <task>` (`test:int` for `--tier int`, `test:e2e` for `--tier e2e`, `test:contract` for
`--tier contract`, `test:wiring` for `--tier wiring`, `test:coverage` for `test --coverage`); each member's script
calls `stackra <task>` again.

`stackra contract` is the `oasdiff` check of the contract tier (ADR 0182 decision 4, STA-2837). For every workspace
member that had a `stackra.manifest.json` at the merge base of `HEAD` and `--base` (`origin/main` by default; CI passes
`HEAD~1`), it projects the manifest to OpenAPI (`openApiOf` of gen) at that commit and in the working tree, brings each
mounted package's shapes in from that package's manifest on the same side, and runs `oasdiff breaking` (on PATH, pinned
in `mise.toml` as `github:oasdiff/oasdiff`; `--oasdiff` names another binary). Each error-level break is a failed row
named by the member folder (`POST /invoices: API path removed without deprecation [api-path-removed-without-deprecation]`);
warnings never fail. A member removed since the base reads as every operation removed; a new one has no baseline. A
break made on purpose is excused by an entry of `tools/contract/accepted-breaks.yaml` (`member`, `operation`, `id`,
`issue`, `reason`, `added`, `expires` at most 30 days later); an expired entry excuses nothing.

`stackra test --tier wiring` (ADR 0182 decision 3, STA-2838) runs in a service that runs as a generated app. It
generates, delivers the pinned engine, then starts the engine's test run in the member with `STACKRA_TEST_TIER=wiring`.
The engine provisions the runtime and a migrated test database and runs the member's `test` script, which is `stackra
test` again: told the tier by the variable, and inside the test run (the engine's runtime configuration or app metadata
is set), it skips gen and runs Vitest with `.stackra/vitest.wiring.config.ts` on the generated
`.stackra/tests/encore-wiring.test.ts`. The suite checks the wiring only: the service, the boot, every endpoint, CronJob,
topic and subscription, the database with each model table migrated, and every raw route (a preflight answers 204; a
guarded call without a credential, or with a bearer token that does not verify, is refused before it runs: 401 or 403
`request_refused`, or 429 from a rate-limiting guard). A typed endpoint is checked as an export only, since the gateway
and the app's auth handler answer it. It needs Docker. `STACKRA_TEST_TIER` counts only inside the test run: anywhere
else it is refused, a run that carries it never starts a second test run, and a test run that exits 0 without the inner
run having started the suite (`.stackra/encore-wiring.ran`) fails. The outer test run is local-only: `encore.app`
carries the id `""` while it runs and gen's file is put back afterwards, so the tier needs no login to the engine
vendor's cloud (a CI job, a fresh workstation).

In a member or at the root, `stackra dev` first starts the dev compose of the root runway's `environments.dev.infra`
(Valkey, SeaweedFS, Mailpit, ClamAV, otel-lgtm; Encore keeps its own Postgres): it writes `.stackra/dev/compose.yaml`
(and `.stackra/dev/compose.shared.yaml` for the `perLane: false` ones, ClamAV by default) and runs
`docker compose -f <file> up --detach --wait`, so each container is healthy before the member starts. The member's run
gets the containers' variables (`CACHE_VALKEY_URL`, `AWS_ENDPOINT_URL_S3`, `SMTP_PORT`, …) unless the shell or
`.stackra/dev-secrets.json` sets them. SeaweedFS's placeholder `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` pair is
added only when the run has no AWS credential of its own (no key variable, `AWS_PROFILE`, web identity token,
container endpoint, `~/.aws/credentials` or `~/.aws/config`): the store takes any signature, so a profile keeps signing
for S3 and for the run's other AWS clients alike. On a host whose only credential is an instance role, an empty
`~/.aws/config` keeps the pair out. `--opt-in <name>[,<name>]` also starts `when: opt-in` blocks; `--no-infra` skips
the step. The containers keep running after `stackra dev` stops; `docker compose -f .stackra/dev/compose.yaml down`
stops them. A member run turbo starts from the root leaves the step to the root run.

A service's `stackra dev` starts the service runtime on the gateway port of `.stackra/dev/ports.json` (so a lane above
0 serves on its shifted port) and never opens a browser. Its own start banner and its dashboard address are taken out
of the output, and `stackra dev: the API is running at <url>` is printed instead; every other line, errors and logs
included, passes as written. `stackra dev --verbose` (or `STACKRA_VERBOSE=1`; a root run hands it to every member)
shows the runtime's raw output, terminal styling included.

`stackra dev --surface <surface>` runs at a product root (ADR 0436 decision 6, app-shells section 15 point 2). It reads
`surfaces.<surface>` (`shell: os/console@3`, `packages`) from the root `runway.yaml`, runs `stackra gen`, writes the
`DevSurface` descriptor to `.stackra/surfaces/<surface>/dev-surface.json`, then starts Vite with the surface's
bundle-mode config (`.stackra/surfaces/<surface>/vite.config.ts`, written by gen's bundle mode). The shell is the
published version at `<--shell-origin or STACKRA_SHELL_ORIGIN>/<owner>/<name>@<version>/` (`--shell` pins a version
inside the surface's line), or with `--os <checkout>` the checkout's `apps/<name>` started with `stackra dev` on its
`environments.dev.port`. The API is `--api`, else `http://localhost:<environments.dev.infra.gateway.port>/`. The Vite
config reads the descriptor to build the page's import map (shell and shared dependencies from the shell URL, the
product bundle from Vite with hot reload) and to proxy the API.

With `--os <checkout>` the shell is that checkout's own Vite on its `runway.yaml` dev port, and it serves the product
packages' `./<surface>` entries from source with the descriptor (`STACKRA_DEV_SURFACE`); no bundle-mode config is
needed. `stackra dev --mobile <app> --os <checkout> --device <udid>` prepares `.stackra/mobile/<app>` with Runway's
`prepareMobileDev`, then `expo prebuild` and a Release `expo run:ios` with no bundler; `stackra dev --product` runs
them all.

## Upgrading an app

`stackra upgrade` moves an app between Stackra releases in one mechanical step (ADR 0199 decision 2, STA-145). Run it
on a clean working tree:

```bash
stackra upgrade --dry-run   # the pins it would move with their diffs, the commands and the notes; writes nothing
stackra upgrade             # move the pins, then pnpm install, each codemod's steps, stackra gen; then the notes
```

1. **Target.** `--to <version>`, else the newest release on the app's registry: the `latest` of `@stackra/cli` where
   `--registry`, `STACKRA_REGISTRY` or the `@stackra:registry` line of the workspace `.npmrc` points (every
   `@stackra/*` package releases at one version). The app is on its oldest exact pin (`--from` overrides it); a pin
   newer than the target is refused, since an upgrade never moves a pin back.
2. **Pins.** Every exact `@stackra/*` and `@stackra-pro/*` pin in `pnpm-workspace.yaml` (the `stackra` catalog,
   overrides) and each member's `package.json` moves to the target, keeping its `^`/`~` prefix and every other byte.
   `workspace:`, `catalog:` and range specifiers are left alone. No source file is edited.
3. **Steps.** `pnpm install`, then the steps of each codemod whose release is after `from` and at or before `to`
   (`UPGRADE_CODEMODS`, `src/node/upgrade/constants/`), then `stackra gen`. The first failure stops the run with exit 1,
   prints the commands left and the re-run that finishes them: `stackra upgrade --from <old> --to <new> --allow-dirty`.
4. **Notes.** The upgrade note of every release line it crossed (ADR 0013 decision 5), oldest first: the pages of
   `apps/docs/src/docs/customers/upgrading`, which the build ships as `dist/upgrade-notes`. They are read after the
   install, from the app's new `@stackra/cli`, so the target's own note is there; a line no copy holds is named with
   its page on the docs site.

`--no-install` writes the edits and prints the commands; `--only <ids>` keeps only those codemods; `--list` prints
them; `--allow-dirty` runs on uncommitted changes; `--json` answers the plan, the notes, the edits and the runs. Exit 0
when it finished, 1 when a command failed, 2 on a usage error. `stackra upgrade-notes` prints the same notes for any
range without changing anything.

A codemod is a command the upgrade can run for the app; a release's prose (what changes, the manual edits, the checks)
is its note page. `UPGRADE_CODEMODS` is empty today: every step of the 0.30.0 to 0.34.0 codemods is done by
`stackra gen` since 0.35.0. A release that needs a command run in the app adds its entry there.

The launcher (a `stackra` installed outside the app) runs `upgrade` and `upgrade-notes` itself and never hands them to
the app's own, older copy. A launcher from before this release can run the newest one with
`pnpm dlx @stackra/cli@latest upgrade`.

## `--profile` means four things

Five commands take `--profile`, and the word names four different things. `minimal` is a value of the first two rows,
with two different meanings.

| Command                     | `--profile` is                                | Values                                                         |
| --------------------------- | --------------------------------------------- | -------------------------------------------------------------- |
| `stackra create`            | the starter profile: which starter files the app gets (ADR 0515) | `minimal` (default), `internal`, `full`; another value exits 2 |
| `stackra db seed`, `seed-pack` | the seed profile: which seed records load (ADR 0190) | `minimal` (default), `demo`, `test`; `minimal` always loads first |
| `stackra testbed`           | the AWS CLI profile the box commands run under | a profile of `~/.aws/config` (default: `STACKRA_TESTBED_AWS_PROFILE`) |
| `stackra eas-preflight record` | the EAS build profile logged with the build id | a key under `build` in the app's `eas.json`                    |

`stackra create` spells the licence flag `--licence`, as Stackra spells the word everywhere else
(`STACKRA_LICENCE_TOKEN`, `skill-licences`); `--license` is its alias, so a call written either way runs, and the two
given with different values exit 2.

## Help, questions and --json

Each command is a console class over its body (the `CliCommand` that does the work, unchanged). The class declares
every option the body reads, with a description, so `stackra <command> --help` lists the arguments, the options and
examples; an unknown option or a bad choice (`gen --backend tsc`) exits 2 before anything runs (STA-2883).

- **Questions**: `stackra new` in a terminal asks what the line left out: the kind, the name, a service's API area, a
  package's category (from the folders under `packages/`), and a template kind's description and summary. Without a
  terminal (CI, a pipe, `--json`, `--no-interaction`) it asks nothing and exits 2 naming the flag to pass.
  `stackra create` asks its nine questions (name, scope, edition, package manager, region when the starter has a root
  runway, description, licence, author, repository) only in a terminal; without one it takes every default, as `--yes`
  does, and the machine check continues on its own.
- **`--json`**: every command writes one document, `{"ok": …, "data": …}`, or `{"ok": false, "error": {code, message,
  why, fix}}`. The text a command prints moves to standard error. `stackra gen --json` reports each member's outcome and
  every refusal and warning with its `code`, `file` (from the working directory), `line`, `column`, `subject`, `message`
  and `fix` (the service runtime's files are a count, `runtimeFiles`, as in the text); `stackra db diff --json` the
  differences; `stackra check --json` (and `validate`, `verify`, `code:check`,
  `code:fix`) `{ phases, findings }`: each phase's `status`, `findings` and `fixable` counts and `durationMs`, and every
  finding, whatever `--format` says (`validate --repository --json`: `{ findings: [{ dir, text }] }`; `--list --json`:
  the steps, `{ name, tool, adr, run }` each); a command with no data of its own reports its exit code and output
  lines. A command that streams (`dev`, `testbed run`, `preview serve`) keeps running with its output on standard
  error and writes that document when it stops. `stackra mcp` speaks the MCP protocol on standard output, so it is
  never run with `--json`.
- **Global flags**: `--help` (`-h`), `--version` (`-V`, upper case), `--verbose` (`-v`, lower case: an error's stack
  and causes), `--quiet` (`-q`), `--no-interaction` (`-n`), `--json`, `--ansi`. `stackra -v` alone prints the
  command list, not the version.
- **Exit codes**: 0 success, 1 failure, 2 a line that cannot run as written (the error names the flag or the usage),
  127 a task's tool that is not installed. Three commands add their own: `mobile onboard` exits 3 when a step is left
  for the owner or blocked; `testbed` exits 73 when the box slot is busy and 75 when no box is healthy (`--no-wait`),
  the box agent's codes (`TESTBED_EXIT`); the retired `spec gate` and `spec trace` check nothing and exit 0 on purpose
  in 0.34.0, so an old CI call keeps running for one release, and say so on standard error (in GitHub Actions also as
  a warning annotation).

## A product's CI: build and deploy

A product with no app members (ADR 0441 decision 2) builds and deploys with two commands, which its CI calls:

- `stackra build --product [--dry-run] [--os <checkout>] [--scope <@scope>] [--env <environment>]` checks every
  surface's shell line and every app's template line out (from the registry, or `--os`), builds each surface's
  extension bundle with Vite against the shell's import map into `dist/bundles/<surface>/<sha12>/`, writes each app's
  config with only its capability flags and its packages built in and starts its EAS build, and writes
  `dist/product/build.json`. `--dry-run` plans the bundles and records the EAS builds; `--surfaces-only` builds the
  surfaces for real and lists the mobile apps as skipped (dev and preview). The lines' scope is `--scope`,
  else `STACKRA_LINE_SCOPE`, else the scope of the product's own packages.
- `stackra deploy --product --env <dev|preview|staging|production> [--dry-run] [--first-release]`
  publishes what was built: the bundles to the asset store and the `host:`, `wellknown:` and `release:` or `canary:`
  rows (wrangler), the landing seed documents listed, and each app's EAS builds submitted under its store accounts. The
  OS facts come from the deploy job: `--assets-bucket`, `--assets-origin`, `--kv-namespace`, `--served`,
  `--canary-scopes`, `--region` or their `STACKRA_*` variables. An environment whose runway names an approval
  (`deploy.approval: github-environment`) deploys only from the job behind that GitHub environment, proved by the
  job's GitHub OIDC token (ADR 0468); `--approved` is still parsed so older jobs run, and proves nothing (`stackra
  promote` treats it the same way). `--surfaces-only` publishes the surfaces with no store check or submission; `--mobile-only` submits the
  mobile builds alone (no edge fact needed) and holds an Android build back while Play has no release. `dist/product/deploy-<env>.json` records what was done (or, in a dry run, planned).

In a member, `dev`, `build`, `start`, `typecheck` and `test` run gen first; `lint` does not (it runs `oxlint .` on the
files as they are), except in a docs site, where gen runs first and `lint` then checks the site's links. Each tool gets
`--config .stackra/<tool>.config.ts` when gen wrote it (ADR 0295 decision 5), and finds its own member-root config
otherwise. A task that no tool serves for the member (a desktop target, a service build before the
Encore target) is refused with the reason, never guessed. Exit codes: 0 success, 1 failure, 2 usage error, 127 a tool
that cannot start.

## Registry items

The Stackra registry (ADR 0453) holds packages and items of four more kinds, each an npm tarball whose `package.json`
carries `"stackra": { "kind": … }` (the shapes and schemas are `@stackra/skills/contracts`).
`stackra add <kind> <name>[@version|@tag]` looks up `@stackra/<kind>-<name>`, then `@stackra-pro/<kind>-<name>`, in
the catalogue API, checks the tarball against its integrity, and installs it:

| Kind      | Goes to                                                                 |
| --------- | ----------------------------------------------------------------------- |
| `skill`   | `.agents/skills/<name>/` (the tarball must hold `SKILL.md`)             |
| `agent`   | `.agents/agents/<name>.md` (from the tarball's `agent.md`)              |
| `mcp`     | `mcpServers.<name>` in `.mcp.yaml`, from `stackra.mcp`; then `mcp sync` |
| `plugin`  | `.agents/plugins/<name>/`                                               |
| `package` | `pnpm add @stackra/<name>` (or `@stackra-pro/<name>`); pinned by pnpm   |

Every non-package install is pinned by name, version, integrity and target in `stackra-items.lock.yaml` at the
workspace root. A target that exists but is not in the lock (a hand-written skill of the same name) is refused, never
overwritten. The registry is a setting: `--registry`, else `STACKRA_REGISTRY`, else the `@stackra:registry` line of
the workspace `.npmrc`, else `https://npm.figentra.com/` (the registry also answers on `npm.stackra.figentra.com`). `@stackra-pro` items read `STACKRA_LICENCE_TOKEN`.

`stackra publish` refuses a member whose `stackra` field is invalid, whose scope is not `@stackra` or `@stackra-pro`,
whose name is not `@<scope>/<kind>-<name>` for its kind (or is, for a package), or that lacks `SKILL.md` (skill) or
`agent.md` (agent); then it runs `pnpm publish --registry <registry>`. Only the release workflow publishes, with the
token of its OIDC exchange (ADR 0453 decision 6); the registry Worker runs the licence and provenance checks.

## The front door: tasks, `x` and the launcher

`stackra` is the one command of a created app (A45 of the 2026-12-04 amendment): it wraps tasks, not tools.

| Task                                   | Runs at the workspace root (default)                                                                  |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `stackra install` (`i`)                | `pnpm install` (pnpm then runs the app's `prepare` script: git hooks, MCP sync)                        |
| `stackra build`, `typecheck`, `lint`, `test` | `turbo run <task>` at the root; in a member, the member tool command as before                   |
| `stackra test:int`, `test:coverage`, `test:e2e`, `clean` | `turbo run <task>`                                                                  |
| `stackra lint:root`                    | `oxlint -c .oxlintrc.jsonc --no-error-on-unmatched-pattern .github/scripts .agents .opencode`          |
| `stackra format`, `format:check`       | `oxfmt --write .`, `oxfmt --check .`                                                                  |
| `stackra spell`                        | `cspell lint --no-progress --dot --gitignore "**/*.{md,mdx,ts,…,toml}"`                                |
| `stackra secrets-scan`                 | `gitleaks git . --config .gitleaks.toml --no-banner --redact`                                         |
| `stackra check`, `verify`              | the quality gate (below); `verify` adds the tests                                                     |

Every task prints the exact command line before it runs it (`$ turbo run test`) and exits with the tool's own code.
A task takes no flag of its own: arguments for the tool go after `--` (`stackra test -- --filter=api`), and a flag
before `--` is a usage error. The tool comes from the workspace root's own `node_modules/.bin` and nowhere else: not a
parent folder, not a global install, not the system `PATH`. When it is missing, the task says so in one line and exits
127 (`stackra install` fixes it). The two exceptions are toolchain binaries the app pins outside its packages: `pnpm`
(`packageManager`) and `gitleaks` (`mise.toml`) come from the system `PATH`.

The tool behind a wrapper task is a default: an app replaces it in its root `package.json` with
`"stackra": { "tasks": { "format": ["biome", "format", "--write", "."] } }` (a list of words, the program first; no
shell). Only the wrapper tasks read it: `build`, `typecheck`, `lint` and `test` at the root always run `turbo run
<task>`, and a name that is no task (`start`, `dev`) has no override. The program must be a tool name in the root's
`node_modules/.bin`: a path, `stackra` itself (in any case, or a link or shim to it), a shell, `env` and the script
runners (`node -e`, `npx`) are refused. That narrows the override but cannot close it, because an installed tool that
starts other programs (`cross-env`, `tsx`) can still start anything. So an agent's rules must treat an edit to
`stackra.tasks` in the root `package.json` as "ask", like an edit to a member's scripts.

The other root scripts already have a command: `dev`, `gen` (and `gen --check`), `validate`, `new`, `structure`,
`doctor` and `db migrate|seed|diff`. Because the tasks are commands, none depends on `pnpm <name>` reaching a script
(`pnpm doctor` and `pnpm sbom` are pnpm's own commands, L103).

`stackra x <tool> [-- arguments]` is the escape hatch: it runs a tool the app installed, by its bin name, from the
app's own `node_modules/.bin` (a member's first, then up to the workspace root), exactly as typed, in the directory it
was typed in. It never falls back to `PATH`, a global install or a download, and refuses a name that is a path or
starts with `-`. It also refuses the CLI itself, judged by the file and not only the name typed (`Stackra` on a
case-insensitive disk, a link or a shim into `@stackra/cli`): run a command by its own name, so permission rules see
it. A `.bin` entry that is a link is followed wherever the package manager pointed it. Be clear about what `x` is: a
general program runner. A runner tool (`stackra x cross-env -- <anything>`) can start any program, Stackra commands
included, so an agent's settings must keep `stackra x` under "ask". The agent guard, not `x`, is what stops a deploy.

**The launcher.** Install the CLI once outside any app (`npm install -g @stackra/cli`), or run it once with
`pnpm dlx @stackra/cli create my-app`. Inside an app that installed its own `@stackra/cli`, the global `stackra` hands
the whole command line to that pinned copy (and says so on standard error when the versions differ). It looks for that
copy only up to the app's root: the nearest folder with `pnpm-workspace.yaml`, or with a `package.json` that pins
`@stackra/cli`. A stray copy in a parent or home folder is never used, and outside any app the launcher runs its own
copy, so `stackra create` works from anywhere. An app that pins the CLI but has not installed it gets no silent stand-in:
only `stackra install` (`i`), help and `--version` run, and every other command stops with one line that says to run
`stackra install`. A copy whose `bin` points outside its package folder is refused the same way. `STACKRA_DELEGATED=1`
forces the launcher's own copy (the delegated child carries it, so two copies never loop).

**Windows** runs Stackra through WSL2. The CLI starts tools through cross-spawn, so a `.cmd` shim in a native Windows
`node_modules/.bin` starts with its arguments escaped, but native Windows stays unsupported (`stackra doctor` warns and
names `wsl --install`); inside WSL2 the POSIX shims run as on Linux and macOS (STA-2899).

`stackra`, `stackra --help` and `stackra help` print the commands grouped as Tasks, Tools, Project and More commands;
help never starts a command (`stackra <command> --help` included). Hidden commands are left out, as the console leaves
them out of every list and suggestion. `stackra --help --json` is the full list.

The page fits the workspace it runs in (`unlistedCommand`, STA-2872). Outside the Stackra core repository it leaves out
that repository's own checks (`REPOSITORY_COMMANDS`: cycles, duplication, doc-standard, the testbed, the consumer gate,
…). Everywhere it leaves out what scripts and agent clients run (`SCRIPT_COMMANDS`: `mcp`, `mcp exec`, `mcp sync`,
`agents sync`, `agents check`), and a command that acts on something the workspace lacks (`COMMAND_FITS`): smoke
without a product's surfaces or mobile app, preview serve without web surfaces, mobile onboard and the mobile build
checks without a mobile app, seed-pack without `seed-packs/`, and the search, settings, audit and operator commands
without their package. A last line counts what was left out; `stackra help --all` lists every command. Nothing is
hidden: each still runs by name and shows its own `--help`.

## The quality gate

`stackra check` runs the same way in core, in every product, in lefthook and in CI. Phases, in order: `config`,
`format` (oxfmt), `spelling` (cspell), `secrets` (gitleaks), `structure`, `docs`, `lint` (oxlint), `hooks` (oxlint `react/rules-of-hooks` over the compiled output of the `.tsx` files in the
component homes, where `lint` has the rule off because it flags a class component's hook fields; ADR 0305), `gen`
(`stackra gen --check`), `typecheck` (`turbo run typecheck`; `tsc --noEmit -p <member>` per member when turbo is
absent or refuses a dependency cycle), `catalogues` and,
opt-in, `test` (`turbo run test`) and `coverage` (`turbo run test:coverage`: each member's unit tier under its ADR 0182
floor, one finding per member below it). `--with-tests` (and so `stackra verify`) adds both. The `config`, `structure`, `docs` and `catalogues` checks come from
`@stackra/repo-checks`. The `spec` phase is retired with the spec gate (2026-12-04); its name is still accepted by `--only` and `--skip` in 0.34.0 and selects nothing. The run stops after the first phase that fails, unless `--keep-going` (every phase runs, so a baseline is one call).
A finding two tools report for the same file under the same meaning (gen `two_declarations_in_file` and lint
`stackra(one-declaration-per-file)`) is reported once, by the earlier phase, noting the later tool agrees; the pairs
live in `SAME_MEANING_RULES`. A phase whose tool is not installed in the
repository reports `skipped (not installed)` on a developer machine. In CI the gate fails closed. CI is `CI` or the
variable of any common CI service (`GITHUB_ACTIONS`, `GITLAB_CI`, `TF_BUILD`, `JENKINS_URL`, `BUILDKITE`, `CIRCLECI`
and others), or `STACKRA_CI` for a runner that sets none. Such a phase fails with one `not-run` finding that names the
tool and how to get it, unless `--allow-skip <phase,…>` names it; then its row reads `skipped by --allow-skip (not
installed)`, it carries one `allowed-skip` warning (so `--format json` and the GitHub annotations report the skip too),
and a line after the table lists those phases. A phase with nothing to check (no specs, no component files) is skipped
everywhere.

Flags: `--fix` (oxfmt writes, oxlint autofixes, `stackra gen` writes, then each checks again), `--affected` (only the
files changed since `--base`, default `origin/main`, plus staged, unstaged and untracked ones), `--only <phase,…>`,
`--skip <phase,…>`, `--with-tests`, `--keep-going`, `--allow-skip <phase,…>` (CI only: a phase whose tool is
missing may be skipped), `--format text|json|github` and `--base <ref>`.
`--list` prints the steps instead of running them, from the same `CHECK_PHASES` and the same flags, one row per step
with the command that runs it alone. The row keeps the flags that change what its step checks (`--fix`, `--affected`,
`--base <ref>`, and `--allow-skip <phase>` when the flag names that step), so a row run as written does what the
listed command would. `--format json` (or `--json`) gives `[{ name, tool, adr, run }]`; `--format github` prints the
text rows. `stackra verify --list` is exactly `stackra check --with-tests --list`. An app's CI reads the gate from it
(one step per row, or `stackra verify`) instead of keeping its own copy.

Output: one line per finding, `path:line:col  tool/rule  message  [fixable]`, grouped by phase, then a table of phase,
status, findings, fixable count and duration. `--format json` prints only the findings array
(`{ phase, tool, rule, path, line, column, message, severity, fixable, adr }`); `--format github` prints `::error`
annotations, then the table. The exit code is 1 when any phase has an error-level finding. A warning never fails.

## Seed packs

A product's defaults are data, not code (owner principle "configuration, not code"; config-model section 6). Each
product keeps one `seed-pack:<product>` in `seed-packs/<product>/` of its repository: `seed-pack.yaml` (`key`,
`product`, a semantic `version`) and one YAML document per record under `profiles/minimal`, `profiles/demo` and
`profiles/test` (ADR 0190). A document has a `kind` (settings, rule-set, workflow-template, studio-template,
role-template, industry-template, checklist-template, plan-catalogue, price-list, offer, fee-schedule, rate-card,
connector-catalogue, brand-kit), the record `key` and `rows`; every row has an `id` and the `answer` id it encodes (`COM-160`), so a changed answer changes one row.

- `stackra seed-pack <product> --check` reads the pack and refuses it with every issue (`seed_pack_header`,
  `seed_profile_unknown`, `seed_kind_unknown`, `seed_record_key_missing`, `seed_record_duplicate`,
  `seed_row_id_missing`, `seed_row_duplicate`, `seed_row_answer_missing`).
- `stackra seed-pack <product> [--profile minimal|demo|test] [--env <e>]` loads `minimal` (then `demo` or `test`),
  asks the member's `@stackra/database/node` runner what it stores (`seedState`), and writes (`applySeed`) only new
  records and seed-owned records whose content hash changed. A record a tenant changed is kept: a new seed version
  only changes the product default underneath.
- `stackra new seed-pack <product>` writes the header and the three profile folders.

## New apps

`stackra create <directory>` (or `npx @stackra/cli create <directory>` before the CLI is installed) makes a new app in
a folder that is missing or empty, the way `laravel new` does (ADR 0515). It asks the app's name, its npm scope, the
edition, the package manager, a one-line description, the licence, the author and the repository, then runs each step
as a task: fetch the starter, check the machine (`stackra doctor` in its fresh mode), write the files, start the git
repository (before the install, so the app's git hooks go in), install, `stackra gen` (its files drawn as a tree),
format with the app's own `format` script, type-check, test and the first commit. A failed step stops the run, keeps
the folder and shows the tail of the step's output; a failed format or commit only warns and is named in the next
steps. A first commit git refuses because it has no user identity (no `user.name` or `user.email`, as on a fresh
machine) is named as that, not as the hooks' refusal, and the next steps add `git config --global user.name` and
`git config --global user.email` before the commit to run again. It writes nothing outside `<directory>`. When the
starter carries an `.agents/` source, it runs
`stackra agents sync` once after writing the files, so the agent links a tarball cannot hold (`.claude/hooks/guard.mjs`)
exist and the app passes `stackra agents check` as created; a sync finding is a warning.

Nothing in `create` needs a person. Every question is a flag (the table below); `--yes` takes every default,
including the doctor's "create anyway?"; and a run without a terminal (CI, a pipe, an agent's sandbox) asks nothing
and takes the same defaults. A child step never reads standard input. So a script runs, for example:

```sh
npx @stackra/cli create my-app --name my-app --scope @my-company --licence MIT --profile minimal \
  --target workers --registry https://npm.stackra.figentra.com/ --yes
```

`tools/scripts/headless-setup-smoke.mjs` proves it in a clean Linux container with no terminal (STA-3624).

The starter is `@stackra/starter`, the Stackra template packed by its release workflow, fetched from the Stackra
registry at this CLI's version (`latest` when that version is missing) and checked against the registry's SHA-512
integrity. The template's `stackra.starter.yaml` names the renames (`acme` becomes the name, scope and product key) and
each profile's files; the app's catalog `stackra` is pinned to this CLI's version, its `.npmrc` maps the Stackra scopes
to the registry, and no lockfile is copied, so the first install resolves fresh. `STACKRA_LICENCE_TOKEN` is checked for
presence only and sent only to the registry origin. The walk-through for customers is
<https://docs.stackra.figentra.com/customers/create>.

| Option | Default | Does |
| --- | --- | --- |
| `--name <name>` | the folder name | the app's package name: lower case, digits and dashes |
| `--scope <@scope>` | `@<name>` | the npm scope of its members |
| `--description <line>` | the starter's | a one-line description for `package.json` |
| `--licence UNLICENSED\|MIT\|ISC` | the starter's; `UNLICENSED` for `minimal` | written to `package.json` and `LICENSE`; `UNLICENSED` writes no licence file |
| `--license UNLICENSED\|MIT\|ISC` | none | the alias of `--licence`; both with different values exit 2 before anything is written |
| `--author <Name <email>>` | none | the author for `package.json` and the licence's copyright line |
| `--repository <handle\|owner/repo\|url>` | none | a GitHub handle (the repository is `<handle>/<name>`), `owner/repo` or a git URL; fills `repository`, `homepage` and `bugs` |
| `--edition free\|pro` | `free` | the edition; `pro` needs `STACKRA_LICENCE_TOKEN` and is offered only when it is set |
| `--pm pnpm` | `pnpm` | the package manager; pnpm only, because the workspace uses pnpm catalogs |
| `--region <region\|preset>` | the starter's region | where staging and production run: an AWS or Google Cloud region id (`us-east-1`, `europe-west1`), a key of the starter's `regions` or a preset (`me`, `eu`, `ksa`); asked when the starter's root runway has something to place (staging, production, a `region` or a `regions` list); with none (the `minimal` profile keeps staging and production commented out) nothing is asked, a `--region` only warns that it placed nothing and `--json` reports no region; a name that is no region is refused before anything is written |
| `--profile minimal\|internal\|full` | `minimal` | `minimal` and `internal`: services and packages, no `apps/` folder, the console a runway surface on a shell line; `full`: the whole template |
| `--registry <url>` | `STACKRA_REGISTRY`, the `.npmrc` here, then the Stackra registry | the registry the starter is fetched from and the app's `.npmrc` maps `@stackra` and `@stackra-pro` to; a value that is not a URL exits 2 before any question |
| `--target compose\|workers` | `compose` | where the deployed services run: `compose` keeps the starter's self-hosted runway; `workers` sends them to Cloudflare Workers in every deployed environment (the `cloudflare` hosting preset, the Workers drivers as config defaults and a generated service member per service, ADR 0542) |
| `--surfaces console,admin,mobile\|none` | the profile's own | the surfaces the app ships (STA-3662): `console` and `admin` (the admin preset) write `surfaces.<name>` on `stackra/console@0` with static delivery and install `@stackra/stackra-console` from `catalog:stackra`; `mobile` writes `mobile.app` on `stackra/mobile@0` with an identity from the app's key and takes the starter's mobile assets and per-locale store listing; a declared surface not chosen is removed; asked in a terminal (default: what the profile declares); without one and without the flag the profile's surfaces stay and the run says which; an unknown name is a usage error |
| `--yes` | off | ask nothing and take every default, the doctor's "create anyway?" included; a run without a terminal never asks |
| `--starter <dir\|tgz>` | the registry | read the starter from a template checkout or a packed `.tgz` instead |
| `--tarballs <dir>` | none | install `@stackra/*` from the packed tarballs in this folder, as overrides (pre-release) |
| `--no-doctor` | doctor on | skip the machine check |
| `--no-install` | install on | stop after writing the files; then `pnpm install` and `pnpm exec stackra gen` by hand |
| `--no-check` | check on | skip the type-check, the tests and the app's own `validate` script |
| `--no-git` | git on | no `git init` before the install and no first commit |

## Agent setup

`stackra agents setup --target <tool>` prepares the project in the working folder for an AI tool and writes that
tool's agent files in the same call, without asking anything (STA-3624). Repeat `--target` for more than one tool.
In a terminal with no `--target` it offers the tools as a multi-select; without a terminal a missing `--target` exits
2 and names the flag, so a script or an agent never waits on a question.

| `--target`    | It makes    | It writes once (never overwritten)                                                                 | Then `agents sync` writes                                                      |
| ------------- | ----------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `claude-code` | `.claude/`  | nothing                                                                                            | `.claude/` agents and links, the settings floor and the guard, `CLAUDE.md`, `.mcp.json` |
| `opencode`    | `.opencode/` | `opencode.json` (instructions and the `.mcp.yaml` servers) unless an `opencode.json` or `opencode.jsonc` is there; the guard plugin unless a plugin runs the guard | `.opencode/` agents and templates, the guard                                  |
| `cursor`      | `.cursor/`  | `.cursor/mcp.json` from `.mcp.yaml`, when there is one                                             | `.cursor/rules/<rule>.mdc` from `.agents/rules/`                               |
| `codex`       | `.codex/`   | nothing                                                                                            | `.codex/config.toml` from `.mcp.yaml` (Codex reads `AGENTS.md` itself)         |

The table is `AGENT_SETUP_TARGETS` of `@stackra/agents`; a new tool is a new entry there. A second run changes
nothing. A link where a tool's folder belongs is a conflict (exit 1) and nothing is written through it; an invalid
`.mcp.yaml` is broken (exit 1) and no MCP file is made from it. Drift the sync cannot fix, such as a kept
`.opencode/plugins/guard/index.mjs` that does not run the guard, exits 1: a tool that would run unguarded is not set up. `--json` returns what was made, written and kept.
It writes only inside the project: the user-level install of ADR 0282 decision 6 is not built yet.

## New members

`stackra new package|service <name>` writes the stackra/template shape: `#src/*` and `#assets/*` imports, the
`./assets/*` export, an `assets/` folder, and `@stackra/*` at `catalog:stackra` when the workspace declares that
catalog (`workspace:*` in this repository). The published name is the app's own scope in an app, and follows ADR 0349
decision 2 in a Figentra product repository. The first row that applies wins:

| Given                                                    | Package                      | Service                              |
| -------------------------------------------------------- | ---------------------------- | ------------------------------------ |
| `--scope @acme`                                          | `@acme/<name>`               | `@acme/service-<name>`               |
| `--scope <product>`                                      | `@figentra/<product>-<name>` | `@figentra/<product>-service-<name>` |
| root package.json `stackra.scope` `@acme`                | `@acme/<name>`               | `@acme/service-<name>`               |
| root package named `@acme/...` (not a first-party scope) | `@acme/<name>`               | `@acme/service-<name>`               |
| root runway `product.key` `<product>`                    | `@figentra/<product>-<name>` | `@figentra/<product>-service-<name>` |
| none of these (this repository, the OS)                  | `@stackra/<name>`            | `@figentra/service-<name>`           |

`stackra create` writes the scope it asks for as the root package.json `stackra.scope`. An app created before that
names its members in its root package's own scope; add `"stackra": { "scope": "@acme" }` to choose another. A
`stackra.scope` that is not an npm scope is ignored, and the first-party scopes (`@stackra`, `@stackra-pro`,
`@figentra`) never count as a root package's own scope.

`--over` regenerates over an existing member: it writes only the files that are missing and prints a line diff for
each authored file that differs from the template, without writing it. It never writes or diffs `CHANGELOG.md` or an
existing `runway.yaml` (ports and sizes are authored), and writes nothing under `src/` (the root module, its test and
`--data`'s example module are written on create only), so `src/modules/` and an authored root module are never touched.

A service is complete on creation: `stackra new service demo --area app --summary "Demo."`, then `pnpm install`, then
`stackra gen` and `stackra test` in the member, with no hand edit and no tool config written. It authors no root module
(gen writes `#stackra/module`; an empty `src/<name>.module.ts` is refused as `empty_module`) and gets one
`createTestingModule` test of the generated one. It pins `encore.dev` to the workspace's reference version (root
`package.json` `stackra.engine`, else the deprecated `stackra.encore`, else the default catalog, else the CLI's own) and
never declares `"sideEffects": false`,
which lets Encore's bundler drop the generated Encore files' `import "./database"` (gen refuses it). It joins the
coverage gate (`"test:coverage": "stackra test --coverage"` and `@vitest/coverage-v8`). `--data` adds the database test peers, `@stackra/testing`, an
example module (`src/modules/notes/`: model, migration, a PGlite unit test, one `.int.test.ts`) and
`"test:int": "stackra test --tier int"`; gen writes `.stackra/vitest.int.config.ts` for a member with an int test.
Every service also gets `"test:wiring": "stackra test --tier wiring"`, the generated wiring suite.
`--repo <path>` names the workspace for every kind; a service written into a folder with no `pnpm-workspace.yaml` also
writes a minimal workspace root (`package.json`, `pnpm-workspace.yaml` with the catalogs it names and `stackra` pinned to
this CLI's version, and an `.npmrc` for the Stackra registry, no token). An existing root is never overwritten.

## Feature pieces

Inside a service, `stackra new` adds the pieces of a feature the way gen expects them, so the next `stackra gen` passes
strict (STA-2855; ADR 0294, 0305, 0159):

| Kind                                         | Writes                                                                                                                                                                                                                                 |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `module <key> [--model <name>]`              | `src/modules/<key>/` with its first model (the singular of the key, or `--model`), as `model` writes it.                                                                                                                              |
| `model <name> --module <key> [--fields ...]` | the model (`HasPublicId` with a free prefix, `Timestamps`, the fields), its create migration (next number, nullability and a comment per column) with a PGlite test, its `CrudService`, its view schema and its Permissions (`read` at L0). |
| `migration <add-...> --module <key> --fields`| the next migration, adding the fields as nullable columns (the expand step), its PGlite test, and the same fields on the model. A NOT NULL column, a drop or a rename is written by hand.                                           |
| `action <verb>-<model> --module <key>`       | the action (`<model>.<verb>`, users and agents; `create` requires an idempotency key, the others take an optional one), its input and output schemas and a unit test; its permission is added to the model's Permissions at L2. `create`, `update` and `delete` are complete. Any other verb loads one row by public id (`PUT /<models>/:id/<verb>`), or with `--collection` acts on the collection (`POST /<models>/<verb>`, no id) and answers a count. |
| `query <verb>-<model> --module <key>`        | the query, its schemas and a unit test: `get` reads one row by public id, `list` and any other verb read one cursor page newest first.                                                                                                 |

`--fields` is `name:type[?]`, comma-separated, with `string`, `text`, `int`, `bool`, `timestamp`, `uuid`, `json` (a
`jsonb` column typed `Json`) and `enum(<a>|<b>)` (quote it in the shell: the model gets a `<Model><Field>` enum written
with `Enum.of` in the module's `enums/`, and the column is `t.enum`); `?` makes the column nullable. The generated
files follow the template's `notes` example: a list input declares `limit` and `cursor` itself, an action or query
holds its service in a field set after `super()`, and the tests' stand-in services never throw. In a service that runs `@stackra/tenancy` a new model is tenant-owned (`BelongsToTenant`,
`t.belongsToTenant()`), or `Model.global` with `--global`. The prefix is kept clear of the shared registry and the
service's own models (`--prefix` to pick one). Each kind declares the packages its files and gen's wiring import, with
the spec the service already uses for `@stackra/*`, formats what it wrote with the workspace's oxfmt, and refuses before
writing anything when a file it would create exists. The service is the nearest folder with a `stackra.config.ts` that
calls `defineService`, or `--member <path>`.

```bash
stackra new module orders --fields title:string,notes:text?
stackra new migration add-status-to-orders --module orders --fields 'status:enum(draft|sent|paid)?'
stackra new action create-order --module orders
stackra new action export-orders --module orders --collection
stackra new query list-orders --module orders
stackra new migration add-due-at-to-orders --module orders --fields dueAt:timestamp?
pnpm install && stackra gen && stackra test
```

## Settings packs

`stackra settings:diff <pack.yaml> --scope-id <scp_…> --scope-path <path>` hands the pack to the member's
`@stackra/settings/node` runner (`settingsDiff`) and prints each row it would change at that node.
`stackra settings:apply` (with `--author <id>` and an optional `--reason`) makes the node's own values equal the pack
through `settingsApply`: one sandbox revision per changed group, locks checked, and a group with a legal floor refused,
since the runner cannot see the holder's market (ADR 0395). Live configuration changes only by promotion.

## Search indexes

`stackra search:reindex [Model]` hands the request to the member's `@stackra/data-maintenance/node` runner
(`searchReindex`), which queues one reindex job (`data_maintenance.index.reindex`, or
`data_maintenance.index.reindex_semantic` with `--semantic`) in the member's queue and returns; the member's workers run it, where its `@Searchable`
models are registered. No model reindexes every registered one; `--scope-id`/`--scope-path` run it in that scope (else
platform-wide); `--since <ISO 8601>` indexes only rows updated since then; `--semantic` backfills the vector passages
instead. A full rebuild records its cursor in `search.indexes`, so a stopped one resumes. `stackra search:status`
prints each index's state (`valid`, `invalid` after a facet change, `rebuilding`), document count, resume cursor and
last rebuild (`searchStatus` of `@stackra/search/node`). Both connect with `directDatabaseUrl()` of `@stackra/database/node`: the member's
`DATABASE_DIRECT_URL`, else its `DATABASE_URL` (ADR 0473).

## The engine

Stackra runs one engine, at one exact version (`ENGINE_VERSION`, 1.58.10), from a per-user cache shared by every
project: `~/.cache/stackra/engine/<version>/` (`$XDG_CACHE_HOME/stackra/engine/<version>/` when that is set, or
`$STACKRA_ENGINE_CACHE/<version>/`). `stackra dev` in a service never runs an engine found on `PATH` or installed
through mise, so the engine no longer belongs in `mise.toml`. Two other commands still start the engine from `PATH`
in this version: the local MCP's engine tools (`stackra mcp`) and `runway secrets sync`; they move to the delivered
engine in a later change.

- **Delivery.** `stackra dev` in a service, and `stackra engine fetch` ahead of time, download the vendor's official
  release archive for macOS or Linux (arm64 or x64; WSL2 counts as Linux), check its SHA-256 against the table pinned
  in the CLI's source (`ENGINE_CHECKSUMS`), unpack it into a fresh folder, ask it its version, and only then move it
  into place. A failed checksum deletes the download and names both hashes; nothing from it is unpacked or run. A
  download that stops half way, or stalls for a minute, resumes on the next run; one that grows past any engine's
  size is stopped and deleted; two runs at once download once.
- **The cache is yours alone.** Its folders are made with mode 0700, and every one, from the cache folder down, must
  belong to you, not be writable by others, and not be a symbolic link (the default `~/.cache` may be a link; its
  owner is still checked). The unpacked binary's own SHA-256 is recorded and checked again before its first use in
  each run, so a binary changed after delivery is never started: it is delivered again.
- **Timeouts.** Every call the CLI makes to a server goes through `outboundFetch` with a time from
  `CLI_OUTBOUND_TIMEOUTS` (ADR 0260 amendment 2026-12-09, STA-3923): the archive host has 60 s to start answering (the
  download's own stall limit then bounds the body), the registry 10 s, the testbed's public-IP lookup 5 s and the
  environment API of `ops bootstrap-operator` 30 s.
- **Offline.** Run `stackra engine fetch` while connected; afterwards nothing needs the network. With an empty cache
  and no network, the command says so and names this step. `STACKRA_ENGINE_HOST` points the download at a mirror
  served over https (plain http only on this machine) with the same file names; the pinned checksums still decide
  what is accepted.
- **The pin.** A created app may name the version in its root `package.json` as `stackra.engine` (the key
  `stackra.encore` still works for this release and is deprecated: rename it; both keys set to different versions are
  refused), or in its default catalog's `encore.dev`. A different version there, in a service's own `encore.dev`, or
  an engine that reports another version, is refused with both versions named, before the engine starts.
- **Network use.** Telemetry is off: every engine process `stackra dev` and `stackra engine fetch` start gets the
  vendor's documented switch, after every other variable, so no dev value turns it back on. While it runs, the
  engine asks its vendor about new releases (about once an hour) and has no switch for that; if the answer demands an
  upgrade, it may try its vendor's installer and stop. That installer never touches Stackra's copy: run
  `stackra engine fetch` again and report the stop.
- **Development override.** `STACKRA_ENGINE_BINARY=<absolute path>` runs that binary instead, with a warning on
  every run, and only at the pinned version.
- **Doctor** reports the delivered engine (ready, not downloaded yet, or a download that will resume), the app's pin,
  every other engine it finds on the machine (information: Stackra never runs them, but all engines on a machine share
  one daemon), and the program holding the daemon's port 9500 when it is not Stackra's engine.

## Operator bootstrap

`stackra ops bootstrap-operator --email <email> [--role <role>] [--env <environment>] [--api <origin>] [--dry-run]`
(STA-1586) calls the environment's own `identity.operator.bootstrap@1` (`POST /platform/operators/bootstrap`); it opens
no database connection. The origin is `https://<edge.apiHost>.<environments.<env>.domains.zone>` from the root
`runway.yaml`, or `--api`; the environment is `--env`, else `STACKRA_ENVIRONMENT`, else `dev`. The credential is the
environment's bootstrap token in `STACKRA_OPS_TOKEN`, sent as a bearer token and never printed (the owner starts
it with the token in its environment; the deploys runbook says how the owner mints it). The action finds the user by email, gives the role
(`owner` by default) at the platform node unless held, and audits the call. It prints `granted`, `already holds`
(nothing written) or `would grant` (`--dry-run`) and exits 0; no user with the email, an error status or an unreachable
origin, or one that gives no answer in 30 s, exits 1.

## db diff

`stackra db diff [--json]` compares the member's models with the schema its migrations build, with no database and no
network: it compiles the member's migrations (its own and its declared packages', in gen's order), replays them on an
in-memory PGlite through the member's own `@stackra/database/node`, and compares tables, columns (type and
nullability), indexes and foreign keys with what the models declare: each many-to-many relation's pivot table (its
two keys, the owner's `tenant_id` and their foreign keys) and a `@Searchable` model's `search_text` and
`search_filters` included, its vectors and rebuild shadows tolerated (search columns on another table are undeclared),
a partial index's predicate compared as Postgres rewrites it (`in` as `= ANY`, `like` as `~~`, casts dropped), and each
model's traits giving the columns and indexes their migration macros write (`HasTree`'s `varchar(33)` `parent_id`,
`ltree` `tree_path`, either nullable, and GiST index; `HasMetadata`'s jsonb bag, its GIN index optional; `Versioned`'s
integer `version`; `Partitioned`'s optional BRIN index), so a trait's column on a table whose model lacks the trait is
undeclared. One line per difference,
`<module>  <table>  <kind>  <subject>  <expected>  <actual>`; `--json` prints the same as an array. Exit 0 when they
agree, 1 on a difference, 2 when a migration does not compile or replay, or `@stackra/database` or PGlite
(`@electric-sql/pglite`, `@electric-sql/pglite-pgvector`) is not installed in the member. Only the member's own modules
are compared; a declared package's tables are its own models'.

## Not here yet

`stackra add` does not list or search the catalogue yet (`GET /-/stackra/v1/catalogue`), and `stackra publish` does
not attach the provenance bundle; the release workflow does (stackra-185). `stackra whoami` (entitlements) is not
built.

`stackra db structure` and `db diff --write` are not built yet (ADR 0159 note). `stackra new` makes
packages, services and seed packs, and renders the template kinds (tooling and apps) through its `scaffold` function. `structure`
(the docs page) and `doctor` move in from `tools/scripts` and their owning packages as those are built
(ADR 0282 consequences). Runway deploy locks for a settings apply are runway's (STA-779 hand-off). Figentra-internal
operations never ship here (ADR 0282 decision 4).
