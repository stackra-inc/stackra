/**
 * Stackra file contract:
 * Purpose: `CreateCommand`, `stackra create <directory>`, the `laravel new` of Stackra (a bare
 *          `npx @stackra/cli create` works only once the `@stackra` scope is mapped to the Stackra registry). It shows
 *          the banner, refuses a folder that is not empty, asks the name, npm scope, edition and package manager,
 *          fetches the starter (`@stackra/starter` from the Stackra registry at the CLI's version, or `--starter
 *          <dir|tgz>`), asks where staging and production run when the starter has a root runway (`--region`: any
 *          AWS or Google Cloud region id, a key of the starter's `regions`, or a preset me, eu or ksa; the default
 *          is the starter's) and places the root runway there (`placeRegion`, for every answer, the starter's own
 *          too: staging and production must name their `region` for `runway validate`; a root runway with nothing to
 *          place, such as the minimal profile's with staging and production still commented out, is not asked and an
 *          explicit `--region` is only warned about, STA-3462), then asks the description, licence (`--licence`, alias
 *          `--license`), author and repository with the starter's own values as
 *          defaults and writes them into the root `package.json` (with `homepage` and `bugs` derived from a GitHub
 *          repository, and the scope as `stackra.scope`, which `stackra new` names new members under), the licence
 *          file and the root `NOTICE` (each question also a flag; `--yes` takes every default; without a terminal
 *          nothing is asked and nothing is required). It runs the doctor for what the profile needs, writes the
 *          profile's files under the chosen names (the `.npmrc` mapping `@stackra` to the registry it fetched from) and renders the launch files (`.claude/launch.json`, the `dev: …`
 *          tasks of `.vscode/tasks.json`) from the app's own runways, as `stackra gen` would (plan item A24), and, when
 *          the starter carries an `.agents/` source, runs `stackra agents sync` once, so the links a tarball cannot
 *          hold (`.claude/hooks/guard.mjs`) exist and the app passes `stackra agents check` (STA-3462). It
 *          starts the git repository BEFORE the install, so the install's hook step finds `.git` and the app has its
 *          git hooks on day one (when the install left none, it runs the app's own `lefthook install`), refuses to
 *          install while the app's effective package-manager config leaves a Stackra scope (`@stackra`,
 *          `@stackra-pro`) unmapped or mapped to a public registry (`scopeRegistryCheck`, printing the exact `.npmrc`
 *          line to add), installs, runs `stackra gen` and shows what it wrote as a tree, formats everything with the
 *          app's own `format` script (a renamed name must not break a table's alignment, so the app passes its own
 *          `format:check`), type-checks and tests, then runs the app's own `validate` script when it has one (the
 *          config, structure and docs checks `pnpm verify` runs without code, so a profile whose own files fail them
 *          is not reported green: a finding is a warning and a next step, STA-3476), each step a task, and makes the
 *          first commit, which the app's git hooks check like any other; a commit git refuses for want of a user
 *          identity (a fresh machine) is named as that, with the two `git config` commands, not as the hooks'
 *          refusal (STA-3462). The next steps name only scripts the app has (`pnpm run doctor`, not a `stackra` that
 *          is not on PATH), say that commits run the hooks, and name no engine. `--target workers` sends the app's
 *          services to Cloudflare Workers in every deployed environment (`workersTarget`: the `cloudflare` hosting
 *          preset, the Workers drivers as config defaults and a generated service member per service, ADR 0542); the
 *          default, `compose`, keeps the starter's self-hosted runway as it is. `--surfaces console,admin,mobile` (or,
 *          in a terminal, the surface question, whose default is what the profile's root runway already declares)
 *          picks the surfaces the app ships (`CREATE_SURFACES`): `applySurfaces` writes each chosen one's root runway
 *          entry (`surfaces.console` and `surfaces.admin` on `stackra/console@0`, `mobile.app` on `stackra/mobile@0`)
 *          and drops each declared one not chosen, adds the console line package the app serves them from, and a
 *          mobile app also takes the starter's mobile assets and per-locale store listing; with no terminal and no
 *          flag nothing is asked, the profile's surfaces are kept and the run says which (STA-3662). Every question,
 *          and the doctor's "create anyway?", is also a flag or takes its default under `--yes` or without a
 *          terminal, and `--registry` names the registry the starter comes from and the app's `.npmrc` maps (default:
 *          `STACKRA_REGISTRY`, the working folder's `.npmrc`, then the Stackra registry), so a script, CI or an
 *          agent's sandbox runs `npx @stackra/cli create <dir> --name … --target … --yes` without a single prompt;
 *          every child step runs with its tools' "do not ask" switches (`NO_PROMPT_ENV`), since none gets standard
 *          input (STA-3624).
 * Boundary: writes only inside `<directory>` and runs pnpm, gen and git there. The starter tarball is checked
 *           against the registry's SHA-512 integrity; `STACKRA_LICENCE_TOKEN` is checked for presence only and sent
 *           only to the registry origin. A failed step stops the run, keeps the folder and names the step; the
 *           format step, the app's own `validate`, the hook install and the first commit only warn, because the app is
 *           usable without them.
 * Runtime: node
 * Governing contract: ADR 0515; STA-1952 spec User Story 1, FR-001 to FR-013; STA-1730 (the console create flow);
 *                     STA-2877 plan items A27 (`git init` before the install, lessons L52, L82 and L128) and
 *                     A13 (`create` formats what it writes, lesson L21); A22 and loop-1 step 9 (the licence,
 *                     description, author and repository questions, lesson L30); A15 (the scope recorded as
 *                     `stackra.scope` for `stackra new`); A33, create half (true next steps, lesson L61); A24
 *                     (the launch files rendered for the app's own runway, lesson L25); ADR 0453 (decisions 4
 *                     and 10: a Stackra scope never resolves from npmjs; STA-2900); ADR 0524 (amendment
 *                     2026-11-27, STA-2896: the app's own region); ADR 0542 (`--target workers`);
 *                     STA-3462 (`--profile` declares its choices); STA-3662 (`--surfaces`); ADR 0441 (decision 3);
 *                     STA-3624 (fully non-interactive: `--registry`, and `--yes` answers the doctor's question too).
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

import { syncAgents } from "@stackra/agents/node";
import { Argument, Command, Option, UsageError, type CommandIo } from "@stackra/console";
import { tarballSpecs } from "@stackra/console/node";
import { resolveRegion } from "@stackra/runway";
import { Str } from "@stackra/validation";

import { ITEM_SCOPES } from "#node/constants/item-scopes.constant";
import { GIT_IDENTITY_COMMANDS } from "#node/create/constants/git-identity-commands.constant";
import { CREATE_SURFACES } from "#node/create/constants/create-surfaces.constant";
import { NO_PROMPT_ENV } from "#node/create/constants/no-prompt-env.constant";
import { appMetadata } from "#node/create/functions/app-metadata.function";
import { applySurfaces } from "#node/create/functions/apply-surfaces.function";
import { declaredSurfaces } from "#node/create/functions/declared-surfaces.function";
import { genTree } from "#node/create/functions/gen-tree.function";
import { gitHooksInstalled } from "#node/create/functions/git-hooks-installed.function";
import { gitIdentityMissing } from "#node/create/functions/git-identity-missing.function";
import { parseSurfaces } from "#node/create/functions/parse-surfaces.function";
import { placeRegion } from "#node/create/functions/place-region.function";
import { readStarter } from "#node/create/functions/read-starter.function";
import { regionPlaceable } from "#node/create/functions/region-placeable.function";
import { repositoryFields } from "#node/create/functions/repository-fields.function";
import { rootScripts } from "#node/create/functions/root-scripts.function";
import { starterFiles } from "#node/create/functions/starter-files.function";
import { starterRegion } from "#node/create/functions/starter-region.function";
import { starterTarball } from "#node/create/functions/starter-tarball.function";
import { starterWorkspace } from "#node/create/functions/starter-workspace.function";
import { workersTarget } from "#node/create/functions/workers-target.function";
import { doctorChecks } from "#node/doctor/functions/doctor-checks.function";
import { npmConfigValue } from "#node/doctor/functions/npm-config-value.function";
import { renderDoctor } from "#node/doctor/functions/render-doctor.function";
import { scopeRegistryCheck } from "#node/doctor/functions/scope-registry-check.function";
import type { DoctorResult } from "#node/doctor/types/doctor-result.type";
import { cliVersion } from "#node/functions/cli-version.function";
import { httpCatalogueClient } from "#node/functions/http-catalogue-client.function";
import { writeLaunchFiles } from "#node/launch-config/functions/write-launch-files.function";
import { registryOrigin } from "#node/functions/registry-origin.function";

/** A package name. */
const NAME = /^[a-z0-9][a-z0-9-._~]*$/;

/** An npm scope. */
const SCOPE = /^@[a-z0-9][a-z0-9-._~]*$/;

/** The licences `create` offers: private (no licence file) or an open licence it writes the text of. */
const LICENCES = [
  { value: "UNLICENSED", hint: "private: all rights reserved, no licence file" },
  { value: "MIT", hint: "open: writes LICENSE" },
  { value: "ISC", hint: "open: writes LICENSE" },
];

/** The licence ids `--licence` (and its alias `--license`) take. */
const LICENCE_ID = /^(UNLICENSED|MIT|ISC)$/;

/** One line of text: a description or an author. */
// No control character and no Unicode line or paragraph separator: an answer lands in LICENSE's copyright line.
const LINE = /^[^\p{Cc}\u2028\u2029]*$/u;

/** The starter profiles `--profile` takes (ADR 0515; each a `profiles` key of `stackra.starter.yaml`). */
const STARTER_PROFILES = ["minimal", "internal", "full"];

/** The published starter. */
const STARTER = "@stackra/starter";

/** The config files lefthook reads, any one of which means the app's git hooks come from lefthook. */
const LEFTHOOK_CONFIGS = [
  "lefthook.yml",
  "lefthook.yaml",
  ".lefthook.yml",
  ".lefthook.yaml",
  "lefthook.json",
  "lefthook.toml",
];

/** The forms a region takes, for the question and the refusal. */
const REGION_FORMS =
  "an AWS or Google Cloud region id (us-east-1, ap-south-1, europe-west1), or a preset (me, eu, ksa)";

/** Creates a new Stackra app. */
export class CreateCommand extends Command({
  name: "create",
  description:
    "Create a new Stackra app from the starter: written, installed, generated and tested",
  bin: true,
}) {
  /** Where to create it. */
  @Argument({ description: "The folder to create the app in (missing or empty)" })
  directory!: string;

  /** The package name. */
  @Option({ description: "The app's package name (default: the folder name)" })
  @Str({ pattern: NAME })
  name?: string;

  /** The npm scope. */
  @Option({ description: "The npm scope of its members, @kebab (default: @<name>)" })
  @Str({ pattern: SCOPE })
  scope?: string;

  /** The one-line description for the root `package.json`. */
  @Option({
    description: "A one-line description for package.json (default: the starter's)",
  })
  @Str({ pattern: LINE })
  description?: string;

  /**
   * The licence, an SPDX id. `--licence` is the flag, written as Stackra writes the word everywhere else
   * (`STACKRA_LICENCE_TOKEN`, `skill-licences`, the docs); `--license` stays as its alias (F-08 of the 0.34.0 CLI test
   * matrix).
   */
  @Option({
    description:
      "The licence: UNLICENSED (private, no licence file), MIT or ISC, written to package.json and LICENSE (default: the starter's; UNLICENSED for minimal)",
  })
  @Str({ pattern: LICENCE_ID })
  licence?: string;

  /**
   * The US spelling of `--licence`, kept so every call written with it still runs; giving both with two different
   * values is refused as a usage error.
   */
  @Option({ description: "The same as --licence (the US spelling, kept as an alias)" })
  @Str({ pattern: LICENCE_ID })
  license?: string;

  /** The author for the root `package.json`. */
  @Option({
    description:
      "The author for package.json and the licence's copyright line, Name <email> (default: none)",
  })
  @Str({ pattern: LINE })
  author?: string;

  /** The repository: a GitHub handle, `owner/repo` or a URL. */
  @Option({
    description:
      "The repository: a GitHub handle (the repository is <handle>/<name>), owner/repo or a git URL; fills repository, homepage and bugs (default: none)",
  })
  @Str
  repository?: string;

  /** The edition to create, `free` or `pro`. */
  @Option({ description: "free, or pro with STACKRA_LICENCE_TOKEN set" })
  @Str({ pattern: /^(free|pro)$/ })
  edition?: string;

  /** The package manager. */
  @Option({ description: "The package manager; pnpm (the workspace uses pnpm catalogs)" })
  @Str({ pattern: /^pnpm$/ })
  pm?: string;

  /** Where staging and production run. */
  @Option({
    description:
      "Where staging and production run: an AWS or Google Cloud region id (us-east-1, europe-west1) or a preset (me, eu, ksa); default: the starter's",
  })
  @Str({ pattern: /^[a-z][a-z0-9-]*[a-z0-9]$/ })
  region?: string;

  /**
   * The starter profile (ADR 0515): which of the starter's files the app gets. Declared as choices, so a typo is a
   * usage error (exit 2) before the starter is fetched, not a failure after it (F-09 of the 0.34.0 CLI test matrix).
   */
  @Option({
    description:
      "The starter profile: minimal (the default: an app of your own with one service), internal or full",
    choices: STARTER_PROFILES,
  })
  @Str
  profile = "minimal";

  /**
   * The registry the starter is fetched from and the app's `.npmrc` maps the Stackra scopes to. Left out, it is
   * `registryOrigin`'s answer (`STACKRA_REGISTRY`, the working folder's `.npmrc`, then the default origin), so the
   * default never changes; a value that is not a URL is a usage error before anything is fetched.
   */
  @Option({
    description:
      "The Stackra registry to fetch the starter from and map @stackra to in the app's .npmrc (default: STACKRA_REGISTRY, the .npmrc here, then the Stackra registry)",
  })
  @Str
  registry?: string;

  /** Where the app's services run once deployed. */
  @Option({
    description:
      "Where the deployed services run: compose (the default: self-hosted) or workers (Cloudflare Workers, ADR 0542)",
  })
  @Str({ pattern: /^(compose|workers)$/ })
  target = "compose";

  /**
   * The surfaces the app ships (STA-3662): a comma list of `CREATE_SURFACES` names, or `none`. Absent, a terminal
   * asks, and a run without one keeps the profile's own (the minimal profile turns on the console).
   */
  @Option({
    description: `The surfaces the app ships, comma-separated: ${CREATE_SURFACES.map((surface) => `${surface.name} (${surface.hint})`).join("; ")}; or none (default: the profile's own)`,
  })
  @Str
  surfaces?: string;

  /** Take every default. */
  @Option({ description: "Ask nothing; take every default" })
  yes = false;

  /** A local starter. */
  @Option({
    description: "Read the starter from a template checkout or a .tgz instead of the registry",
  })
  @Str
  starter?: string;

  /** Packed `@stackra/*` tarballs to install from. */
  @Option({
    description: "Install @stackra packages from the tarballs in this folder (pre-release checks)",
  })
  @Str
  tarballs?: string;

  /** Run the doctor first. */
  @Option({ description: "Check the machine first (--no-doctor to skip)" })
  doctor = true;

  /** Install the dependencies. */
  @Option({
    description: "Install, generate and check (--no-install stops after writing the files)",
  })
  install = true;

  /** Type-check, test and run the app's own `validate` script. */
  @Option({
    description:
      "Type-check, test and validate after gen (--no-check to skip); the first commit still runs the app's git hooks",
  })
  check = true;

  /** Start the repository and make the first commit. */
  @Option({
    description:
      "git init before the install (so the git hooks go in) and the first commit (--no-git to skip)",
  })
  git = true;

  /** Creates the app and returns what it made. */
  async handle(io: CommandIo): Promise<Readonly<Record<string, unknown>>> {
    io.output.banner();
    const cwd = io.cwd;
    const directory = resolve(cwd, this.directory);
    if (existsSync(directory) && readdirSync(directory).length > 0)
      throw new Error(`${directory} exists and is not empty; choose a new folder`);
    // `--licence` and its alias `--license` are one answer: two different values are a usage error, before anything runs.
    if (this.licence !== undefined && this.license !== undefined && this.licence !== this.license)
      throw new UsageError(
        `--licence ${this.licence} and --license ${this.license} disagree`,
        "Pass one of them (--licence is the flag; --license is its alias)",
      );
    const licenceFlag = this.licence ?? this.license;
    // Checked before anything is asked or fetched: an unknown surface is a usage error (exit 2), STA-3662.
    const surfacesFlag = this.surfaces === undefined ? undefined : parseSurfaces(this.surfaces);
    // Before any question: a `--registry` that is not a URL is a usage error (exit 2), not a failure after the answers.
    const registry = registryOrigin(cwd, this.registry);

    const ask = async <T>(
      flag: T | undefined,
      fallback: T,
      question: () => Promise<T>,
    ): Promise<T> => flag ?? (this.yes ? fallback : await question());
    const folderName = basename(directory)
      .toLowerCase()
      .replaceAll(/[^a-z0-9-]+/g, "-");
    const name = await ask(this.name, folderName, () =>
      io.prompt.text({
        message: "What is the app called?",
        default: folderName,
        validate: (value) =>
          NAME.test(value) ? undefined : "Use lower-case letters, digits and dashes",
        option: "name",
      }),
    );
    const scope = await ask(this.scope, `@${name}`, () =>
      io.prompt.text({
        message: "Which npm scope do its members use?",
        default: `@${name}`,
        validate: (value) =>
          SCOPE.test(value) ? undefined : "Use @ and lower-case letters, digits and dashes",
        option: "scope",
      }),
    );
    const licensed = Boolean(process.env["STACKRA_LICENCE_TOKEN"]);
    const edition = await ask(this.edition, "free", () =>
      io.prompt.select({
        message: "Which edition?",
        default: "free",
        choices: [
          { value: "free", label: "Free" },
          ...(licensed ? [{ value: "pro", label: "Pro", hint: "your licence is set" }] : []),
        ],
        option: "edition",
      }),
    );
    if (edition === "pro" && !licensed)
      throw new Error(
        "the Pro edition needs STACKRA_LICENCE_TOKEN; create the free edition or set your licence",
      );
    const pm = await ask(this.pm, "pnpm", () =>
      io.prompt.select({
        message: "Which package manager?",
        default: "pnpm",
        choices: [{ value: "pnpm", hint: "the workspace uses pnpm catalogs" }],
        option: "pm",
      }),
    );

    const version = cliVersion();
    const starter = await io.output.task("Fetching the starter", () =>
      this.readStarter(cwd, registry, version),
    );
    const starterOptions = {
      profile: this.profile,
      name,
      scope,
      stackraVersion: version,
      registry,
      ...(this.tarballs === undefined
        ? {}
        : { tarballs: tarballSpecs(resolve(cwd, this.tarballs)) }),
    };
    let written = starterFiles(starter, starterOptions);
    // The surfaces (STA-3662): the flag, else the question in a terminal, else (no terminal, `--yes`) what the
    // profile's root runway declares, said so a run in CI or by an agent shows what it got.
    const declared = declaredSurfaces(written);
    let surfaces = declared;
    if (written.has("runway.yaml")) {
      const answer = await ask(surfacesFlag, declared, () =>
        io.prompt.multiselect({
          message: "Which surfaces does the app ship?",
          default: declared,
          choices: CREATE_SURFACES.map((surface) => ({ value: surface.name, hint: surface.hint })),
          option: "surfaces",
        }),
      );
      // In the table's order, whatever order the answer ticked them in, so the comparison below is by content.
      surfaces = CREATE_SURFACES.map((surface) => surface.name).filter((surfaceName) =>
        answer.includes(surfaceName),
      );
      if (surfacesFlag === undefined && (this.yes || !io.interactive))
        io.output.info(
          `surfaces: ${declared.length === 0 ? "none" : declared.join(", ")} (the ${this.profile} profile's own; pass --surfaces ${CREATE_SURFACES.map((surface) => surface.name).join(",")} or none to choose)`,
        );
      if (surfaces.join(",") !== declared.join(",")) {
        // A surface the profile did not have brings its own starter paths (the mobile app's assets and store listing).
        const include = CREATE_SURFACES.filter(
          (surface) => surfaces.includes(surface.name) && !declared.includes(surface.name),
        ).flatMap((surface) => surface.include ?? []);
        if (include.length > 0) written = starterFiles(starter, { ...starterOptions, include });
        written = applySurfaces(written, surfaces, {
          name,
          key: name.replaceAll(/[^a-z0-9]/g, ""),
          stackraVersion: version,
        });
      }
    } else if (surfacesFlag !== undefined)
      // Said, not dropped silently: with no root runway there is nowhere to write a surface.
      io.output.warn(
        `--surfaces ${this.surfaces ?? ""} placed nothing: the starter's ${this.profile} profile has no root runway.yaml`,
      );
    // A starter with no root runway, or one with nothing to place (the minimal profile keeps staging and production
    // commented out), is not asked: the answer would be dropped. A `--region` is still checked (STA-3462, R6).
    const placed = starterRegion(written);
    const rootRunway = written.get("runway.yaml");
    const placeable =
      rootRunway !== undefined && regionPlaceable(new TextDecoder().decode(rootRunway));
    // The question's default, `--yes` and a run without a terminal all take the same region.
    const regionDefault = placed.name ?? "us-east-1";
    const region = placeable
      ? await ask(this.region, regionDefault, () =>
          io.prompt.text({
            message: `Where do staging and production run? ${REGION_FORMS}`,
            default: regionDefault,
            validate: (value) =>
              resolveRegion(placed, value) === undefined ? `Name ${REGION_FORMS}` : undefined,
            option: "region",
          }),
        )
      : this.region;
    // Placed even when the answer is the starter's own region: a starter may list it only in `regions`, and
    // `checkEnvironmentRegion` refuses a staging or production that names no `region` (STA-2896 review).
    if (region !== undefined) {
      const resolved = resolveRegion(placed, region);
      if (resolved === undefined)
        throw new Error(`--region ${region} is not a region Runway knows: name ${REGION_FORMS}`);
      if (placeable && rootRunway !== undefined)
        written.set(
          "runway.yaml",
          new TextEncoder().encode(placeRegion(new TextDecoder().decode(rootRunway), resolved)),
        );
      // Said, not dropped silently: the region lands nowhere until staging or production is written.
      else
        io.output.warn(
          `--region ${region} placed nothing: the starter's root runway has no staging or production yet; set \`region: ${resolved.key}\` on each when you uncomment them`,
        );
    }

    // The package questions come after the fetch, so each default is what the starter's profile already says: an
    // answer of Enter (or `--yes`, or no terminal) keeps the file as the starter shipped it.
    const current = this.rootManifest(written);
    const starterDescription =
      typeof current["description"] === "string" ? current["description"] : "";
    const starterLicence =
      typeof current["license"] === "string" ? current["license"] : "UNLICENSED";
    const description = await ask(this.description, starterDescription, () =>
      io.prompt.text({
        message: "Describe the app in one line",
        default: starterDescription,
        validate: (value) => (LINE.test(value) ? undefined : "Use one line"),
        option: "description",
      }),
    );
    const license = await ask(licenceFlag, starterLicence, () =>
      io.prompt.select({
        message: "Which licence?",
        default: starterLicence,
        choices: [
          ...(LICENCES.some(({ value }) => value === starterLicence)
            ? []
            : [{ value: starterLicence, hint: "the starter's" }]),
          ...LICENCES,
        ],
        option: "licence",
      }),
    );
    const author = await ask(this.author, "", () =>
      io.prompt.text({
        message: "Who is the author? (Name <email>; empty for none)",
        default: "",
        validate: (value) => (LINE.test(value) ? undefined : "Use one line"),
        option: "author",
      }),
    );
    const repository = await ask(this.repository, "", () =>
      io.prompt.text({
        message:
          "Where will the code live? (a GitHub handle, owner/repo or a git URL; empty for none)",
        default: "",
        validate: (value) => {
          if (value.trim() === "") return undefined;
          try {
            repositoryFields(value, name);
            return undefined;
          } catch (error) {
            return error instanceof Error ? error.message : String(error);
          }
        },
        option: "repository",
      }),
    );
    const answered = appMetadata(written, {
      name,
      // `stackra new` reads it, so a new member lands under this app's scope without `--scope` (A15).
      scope,
      ...(description === starterDescription ? {} : { description }),
      // A starter with no licence field keeps none: the question's UNLICENSED default is not an answer (review L8).
      ...(current["license"] === undefined && license === starterLicence ? {} : { license }),
      author,
      repository,
      year: new Date().getFullYear(),
    });
    // The Workers target is configuration in the root runway; the self-hosted default changes nothing (ADR 0542).
    const files = this.target === "workers" ? workersTarget(answered) : answered;

    if (this.doctor) {
      const results = await io.output.task("Checking the machine", () =>
        doctorChecks(dirname(directory), starterWorkspace(files), { fresh: true }),
      );
      if (results.some((result) => result.status !== "ok")) {
        for (const line of renderDoctor(results).split("\n")) io.output.line(line);
        // `--yes` answers this question too (its default), so a terminal run with `--yes` never stops here; without a
        // terminal the console's prompter takes the same default (STA-3624).
        if (
          !this.yes &&
          !(await io.prompt.confirm({
            message: "Create the app anyway? (`stackra dev` stops until these are fixed)",
            default: true,
          }))
        )
          return { directory, created: false };
      }
    }

    await io.output.task(`Writing ${files.size} files (profile ${this.profile})`, () => {
      for (const [path, bytes] of files) {
        const target = join(directory, path);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, bytes);
      }
      // gen owns the launch files; rendering them now from the app's own runways (not the starter's) means Claude and
      // VS Code find the app's servers before the install, and `stackra validate` agrees with them (A24, L25).
      if (files.has("runway.yaml")) writeLaunchFiles(directory, false);
    });
    // A starter tarball holds no symbolic links, so the agent links `stackra agents sync` makes (the guard under
    // `.claude/hooks/`) are made here, once; the app then passes `stackra agents check` (STA-3462, R5). Only for a
    // starter with an `.agents/` source, and a finding is a warning: the app works without the links.
    if ([...files.keys()].some((path) => path.startsWith(".agents/"))) {
      const agents = syncAgents(directory);
      for (const finding of [...agents.conflict, ...agents.broken])
        io.output.warn(`stackra agents sync: ${finding}`);
    }

    // A failed step ends the run and its task shows the tail of the step's output (the process port's detail).
    // No step gets standard input, so each runs with its tools' "do not ask" switches (`NO_PROMPT_ENV`, STA-3624).
    const step = (command: string, args: readonly string[]) =>
      io.process.run(command, args, { cwd: directory, env: NO_PROMPT_ENV });

    // The repository comes first (A27): the install's hook step (lefthook's postinstall, the app's `prepare`) only
    // writes the git hooks when `.git` exists, and the app's own script tests (`test-tiers`) read `git ls-files`. A
    // machine without git still gets its app: the failure is a warning, as the commit's is.
    let gitStarted = false;
    if (this.git) {
      try {
        await io.output.task("Starting the git repository", () => step("git", ["init", "-q"]));
        gitStarted = true;
      } catch (error) {
        io.output.warn(
          `the folder is ready but not a git repository: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    // The app's git hooks come from lefthook when it ships a lefthook config.
    const lefthook = LEFTHOOK_CONFIGS.some((path) => files.has(path));
    let hooks = !lefthook;

    const scripts = rootScripts(files);
    // Without the install there is no formatter yet, so the next steps name it; a failed format step does the same.
    let formatted = !scripts.has("format");
    // False once the app's own `validate` reported findings (STA-3476); the next steps then name it.
    let validated = true;
    let generated: string[] = [];
    if (this.install) {
      // Before anything resolves: an unmapped Stackra scope would install from where anyone can publish (ADR 0453).
      await this.refuseUnmappedScopes(io, directory, pm, registry);
      await io.output.task(`Installing with ${pm}`, () => step(pm, ["install"]));
      if (gitStarted && lefthook) {
        hooks = gitHooksInstalled(directory);
        // The install normally wrote them; when it did not (a `prepare` without the hook step, a dependency built
        // before `.git` existed), the app's own hook install puts them in. A failure leaves the app usable: it is
        // a warning and the next steps name the command.
        if (!hooks)
          try {
            await io.output.task("Installing the git hooks", () =>
              step(pm, ["exec", "lefthook", "install"]),
            );
            hooks = gitHooksInstalled(directory);
          } catch (error) {
            io.output.warn(
              `the git hooks are not installed: ${error instanceof Error ? error.message : String(error)}`,
            );
          }
      }
      const wrote = await io.output.task("Running stackra gen", () =>
        step(pm, ["exec", "stackra", "gen"]),
      );
      generated = [...wrote.output.matchAll(/^wrote (\S+)$/gm)].map((match) => match[1] ?? "");
      io.output.title(`stackra gen wrote ${generated.length} files`);
      io.output.tree(genTree(generated));
      // The rename changed names inside tables and wrapped lines: the app's own formatter, with the app's own config,
      // puts them right, after gen so its files are covered too, and before the first commit's format hook looks
      // (A13, L21; review L2). Formatting is cosmetic, so a failure is a warning and the next steps name the script.
      if (scripts.has("format"))
        try {
          await io.output.task("Formatting the files", () => step(pm, ["run", "format"]));
          formatted = true;
        } catch (error) {
          io.output.warn(
            `the files are not formatted: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      if (this.check) {
        await io.output.task("Type-checking", () => step(pm, ["run", "typecheck"]));
        await io.output.task("Testing", () => step(pm, ["run", "test"]));
        // Typecheck and test alone said green while the app's own `pnpm verify` failed on files the profile wrote
        // (STA-3476: a skill, a workflow's concurrency). `validate` is the app's no-code half of `verify` (config,
        // structure, docs), so it runs here too, when the app has the script. A finding is a warning, not a stop:
        // the app builds and runs, so the folder is still committed, but the run no longer reads as all green and the
        // next steps name the script to run again.
        if (scripts.has("validate"))
          try {
            await io.output.task("Validating the app's own checks", () =>
              step(pm, ["run", "validate"]),
            );
          } catch (error) {
            validated = false;
            io.output.warn(
              `the app's own checks report findings on the files it was created with: ${error instanceof Error ? error.message : String(error)}. Fix what they name, then run \`${pm} run validate\``,
            );
          }
      }
    }

    // The app's hooks (format, lint, secret scan, spelling, the message check) run on this commit like on any other;
    // nothing skips them, so a refusal is named as the hooks' and the next steps give the commit to run again.
    const message = "chore: create the app with stackra create";
    const hooksRan = gitStarted && lefthook && hooks;
    let committed = false;
    // Set when git refused the commit for want of a user identity (a fresh machine: no `user.name`/`user.email`),
    // which no hook caused; the warning and the next steps then give the two `git config` commands (STA-3462).
    let identityMissing = false;
    if (gitStarted) {
      try {
        await io.output.task(
          hooksRan
            ? "Making the first commit (the app's git hooks check it)"
            : "Making the first commit",
          async () => {
            await step("git", ["add", "-A"]);
            await step("git", ["commit", "-q", "-m", message]);
          },
        );
        committed = true;
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        // The step's output (a `CommandError`'s detail) is where git says why; the message only names the exit code.
        const output = (error as { readonly detail?: unknown } | null)?.detail;
        identityMissing = gitIdentityMissing(
          `${detail}\n${typeof output === "string" ? output : ""}`,
        );
        // Git with no identity refuses every commit, hooks or none: blaming the hooks would send the developer to
        // fix files that are fine (seen on a fresh build box, exit 128), so that case is named on its own.
        io.output.warn(
          identityMissing
            ? `git has no user identity on this machine (no user.name or user.email), so the folder is ready but not committed: ${detail}. Set one with \`${GIT_IDENTITY_COMMANDS.join("` and `")}\`, then run \`git add -A && git commit -m "${message}"\``
            : hooksRan
              ? `the app's git hooks refused the first commit, so the folder is ready but not committed: ${detail}. Fix what they name (often \`${pm} run format\`), then run \`git add -A && git commit -m "${message}"\``
              : `the folder is ready but not committed: ${detail}`,
        );
      }
    }

    io.output.note(
      [
        `cd ${this.directory}`,
        ...(this.install
          ? []
          : [
              `${pm} install`,
              `${pm} exec stackra gen`,
              ...(scripts.has("format") ? [`${pm} run format`] : []),
            ]),
        ...(this.install && gitStarted && !hooks ? [`${pm} exec lefthook install`] : []),
        ...(this.install && !formatted ? [`${pm} run format`] : []),
        // The app's own checks reported findings on the files it was created with (STA-3476).
        ...(validated ? [] : [`${pm} run validate   # the findings above`]),
        // Git needs an identity before the commit below can work (STA-3462).
        ...(gitStarted && identityMissing ? GIT_IDENTITY_COMMANDS : []),
        ...(gitStarted && !committed ? [`git add -A && git commit -m "${message}"`] : []),
        // Say it before the developer's first commit meets them (review M3).
        ...(gitStarted && lefthook
          ? [
              "# every commit runs the app's git hooks: format, lint, secret scan, spelling, message",
            ]
          : []),
        // Only the app's own scripts: `stackra` itself is a dev dependency, not on PATH, so the doctor runs as
        // `pnpm run doctor` (A33, L61).
        ...(scripts.has("dev") ? [`${pm} dev`] : []),
        // The mobile app's ids are placeholders from the app's key until the developer sets the store's (STA-3662).
        ...(surfaces.includes("mobile") && !declared.includes("mobile")
          ? [
              "# set mobile.app.identity (bundle id, package, scheme) in runway.yaml before the first store build",
            ]
          : []),
        ...(scripts.has("doctor") ? [`${pm} run doctor   # what the machine still needs`] : []),
        "https://docs.stackra.figentra.com",
      ].join("\n"),
      "info",
      "Next",
    );
    return {
      directory,
      name,
      scope,
      license,
      edition,
      // Only a region that was placed: a `--region` the starter had nowhere to put is not reported as the app's.
      ...(region === undefined || !placeable ? {} : { region }),
      profile: this.profile,
      surfaces,
      files: files.size,
      generated,
      git: gitStarted,
      committed,
      hooks,
    };
  }

  /**
   * Refuses the install while the app's effective config (its `.npmrc`, `~/.npmrc`, the `registries` of its
   * `pnpm-workspace.yaml`, as the package manager reads them) leaves a Stackra scope unmapped or mapped to a public
   * registry: `@stackra/*` would then install from where anyone can publish under that name (dependency confusion,
   * ADR 0453). A scope mapped to another host, or a config the package manager could not answer for, is a warning.
   *
   * @param io - the command's console: the process port runs `<pm> config get`, the output shows flagged rows.
   * @param directory - the new app's folder, where the config is read as the install will read it.
   * @param pm - the package manager the install runs.
   * @param origin - the registry the app's `.npmrc` maps the Stackra scopes to (`--registry`, else
   *                 `registryOrigin`'s answer), so a `--registry` run is checked against the registry it wrote, not
   *                 against a `STACKRA_REGISTRY` the flag overrode (STA-3624).
   * @throws Error when a Stackra scope is unmapped or mapped to a public registry.
   */
  private async refuseUnmappedScopes(
    io: CommandIo,
    directory: string,
    pm: string,
    origin: string,
  ): Promise<void> {
    // One `config get` per key, as the install will read it; undefined when the package manager could not answer.
    const get = async (key: string): Promise<{ value: string | undefined } | undefined> => {
      const { code, output } = await io.process.run(pm, ["config", "get", key, "--json"], {
        cwd: directory,
        env: NO_PROMPT_ENV,
        check: false,
      });
      return code === 0 ? { value: npmConfigValue(output) } : undefined;
    };
    const rows = await io.output.task(
      "Checking the Stackra scopes map to the Stackra registry",
      async () => {
        const registry = await get("registry");
        const checked: DoctorResult[] = [];
        for (const scope of ITEM_SCOPES) {
          const scoped = await get(`${scope}:registry`);
          checked.push(
            scopeRegistryCheck(
              scope,
              registry && scoped ? { scoped: scoped.value, registry: registry.value } : undefined,
              origin,
            ),
          );
        }
        return checked;
      },
    );
    const flagged = rows.filter((row) => row.status !== "ok");
    if (flagged.length === 0) return;
    for (const line of renderDoctor(flagged).split("\n")) io.output.line(line);
    if (flagged.some((row) => row.status === "fail"))
      throw new Error(
        "refusing to install: a Stackra scope is not mapped to the Stackra registry, so it would resolve from where anyone can publish under its name (ADR 0453); fix the .npmrc line shown above, then run pnpm install",
      );
  }

  /** The root `package.json` of the files `starterFiles` returned, or an empty object without one. */
  private rootManifest(files: ReadonlyMap<string, Uint8Array>): Readonly<Record<string, unknown>> {
    const bytes = files.get("package.json");
    if (bytes === undefined) return {};
    try {
      const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
      return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
    } catch {
      // The install refuses a broken package.json and names it; the questions just take no default from it.
      return {};
    }
  }

  /** The starter: `--starter`, else the registry's at the CLI's version, else its latest. */
  private async readStarter(
    cwd: string,
    registry: string,
    version: string,
  ): Promise<Map<string, Uint8Array>> {
    if (this.starter !== undefined) return readStarter(resolve(cwd, this.starter));
    const client = httpCatalogueClient({
      origin: registry,
      token: process.env["STACKRA_LICENCE_TOKEN"] || undefined,
    });
    // shortcut: falls back to `latest` when the CLI's own version has no starter; pick the newest of the CLI's minor
    // line once the catalogue lists versions.
    const { bytes } = await client
      .tarball(STARTER, version)
      .catch(() => client.tarball(STARTER, "latest"));
    return starterTarball(bytes);
  }
}
