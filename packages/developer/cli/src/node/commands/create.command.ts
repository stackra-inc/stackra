/**
 * Stackra file contract:
 * Purpose: `CreateCommand`, `stackra create <directory>` (also `npx @stackra/cli create <directory>`), the `laravel
 *          new` of Stackra: shows the banner, refuses a folder that is not empty, asks the name, npm scope, edition
 *          and package manager (each also a flag; `--yes` takes every default; without a terminal nothing is asked),
 *          fetches the starter (`@stackra/starter` from the Stackra registry at the CLI's version, or `--starter
 *          <dir|tgz>`), runs the doctor for what the profile needs, writes the profile's files under the chosen
 *          names, starts the git repository BEFORE the install (so the install's hook step finds `.git` and the app
 *          has its git hooks on day one; when the install left none, it runs the app's own `lefthook install`),
 *          installs, formats what it wrote with the app's own `format` script (a renamed name must not break a
 *          table's alignment, so the app passes its own `format:check` with no edit), runs `stackra gen` and shows what it wrote as a tree, each step a task, type-checks and tests, makes the
 *          first commit and prints the next steps.
 * Boundary: writes only inside `<directory>` and runs pnpm, gen and git there. The starter tarball is checked
 *           against the registry's SHA-512 integrity; `STACKRA_LICENCE_TOKEN` is checked for presence only and sent
 *           only to the registry origin. A failed step stops the run, keeps the folder and names the step.
 * Runtime: node
 * Governing contract: ADR 0515; STA-1952 spec User Story 1, FR-001 to FR-013; STA-1730 (the console create flow);
 *                     STA-2877 plan items A27 (`git init` before the install, lessons L52, L82 and L128) and
 *                     A13 (`create` formats what it writes, lesson L21).
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

import { Argument, Command, Option, type CommandIo } from "@stackra/console";
import { tarballSpecs } from "@stackra/console/node";
import { Str } from "@stackra/validation";

import { genTree } from "#node/create/functions/gen-tree.function";
import { gitHooksInstalled } from "#node/create/functions/git-hooks-installed.function";
import { readStarter } from "#node/create/functions/read-starter.function";
import { rootScripts } from "#node/create/functions/root-scripts.function";
import { starterFiles } from "#node/create/functions/starter-files.function";
import { starterTarball } from "#node/create/functions/starter-tarball.function";
import { starterWorkspace } from "#node/create/functions/starter-workspace.function";
import { doctorChecks } from "#node/doctor/functions/doctor-checks.function";
import { renderDoctor } from "#node/doctor/functions/render-doctor.function";
import { cliVersion } from "#node/functions/cli-version.function";
import { httpCatalogueClient } from "#node/functions/http-catalogue-client.function";
import { registryOrigin } from "#node/functions/registry-origin.function";

/** A package name. */
const NAME = /^[a-z0-9][a-z0-9-._~]*$/;

/** An npm scope. */
const SCOPE = /^@[a-z0-9][a-z0-9-._~]*$/;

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

/** Creates a new Stackra app. */
export class CreateCommand extends Command({
  name: "create",
  description:
    "Create a new Stackra app: a web console and a service, generated, installed and tested",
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

  /** The edition to create, `free` or `pro`. */
  @Option({ description: "free, or pro with STACKRA_LICENCE_TOKEN set" })
  @Str({ pattern: /^(free|pro)$/ })
  edition?: string;

  /** The package manager. */
  @Option({ description: "The package manager; pnpm (the workspace uses pnpm catalogs)" })
  @Str({ pattern: /^pnpm$/ })
  pm?: string;

  /** The starter profile. */
  @Option({ description: "The starter profile: minimal (a console and one service) or full" })
  @Str({ pattern: /^[a-z][a-z0-9-]*$/ })
  profile = "minimal";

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

  /** Type-check and test. */
  @Option({ description: "Type-check and test after gen (--no-check to skip)" })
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
      this.readStarter(cwd, version),
    );
    const files = starterFiles(starter, {
      profile: this.profile,
      name,
      scope,
      stackraVersion: version,
      ...(this.tarballs === undefined
        ? {}
        : { tarballs: tarballSpecs(resolve(cwd, this.tarballs)) }),
    });

    if (this.doctor) {
      const results = await io.output.task("Checking the machine", () =>
        doctorChecks(dirname(directory), starterWorkspace(files), { fresh: true }),
      );
      if (results.some((result) => result.status !== "ok")) {
        for (const line of renderDoctor(results).split("\n")) io.output.line(line);
        if (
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
    });

    // A failed step ends the run and its task shows the tail of the step's output (the process port's detail).
    const step = (command: string, args: readonly string[]) =>
      io.process.run(command, args, { cwd: directory });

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
    let generated: string[] = [];
    if (this.install) {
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
      // The rename changed names inside tables and wrapped lines: the app's own formatter, with the app's own config,
      // puts them right before gen runs and before the first commit's format hook looks (A13, L21).
      if (scripts.has("format"))
        await io.output.task("Formatting the files", () => step(pm, ["run", "format"]));
      const wrote = await io.output.task("Running stackra gen", () =>
        step(pm, ["exec", "stackra", "gen"]),
      );
      generated = [...wrote.output.matchAll(/^wrote (\S+)$/gm)].map((match) => match[1] ?? "");
      io.output.title(`stackra gen wrote ${generated.length} files`);
      io.output.tree(genTree(generated));
      if (this.check) {
        await io.output.task("Type-checking", () => step(pm, ["run", "typecheck"]));
        await io.output.task("Testing", () => step(pm, ["run", "test"]));
      }
    }

    if (gitStarted) {
      try {
        // The hooks run on this commit when the install put them in, so they see the app exactly as `create` left it.
        await io.output.task("Making the first commit", async () => {
          await step("git", ["add", "-A"]);
          await step("git", ["commit", "-q", "-m", "chore: create the app with stackra create"]);
        });
      } catch (error) {
        io.output.warn(
          `the folder is ready but not committed: ${error instanceof Error ? error.message : String(error)}`,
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
              ...(scripts.has("format") ? [`${pm} run format`] : []),
              `${pm} exec stackra gen`,
            ]),
        ...(this.install && gitStarted && !hooks ? [`${pm} exec lefthook install`] : []),
        `${pm} dev`,
        "stackra doctor        # what the machine still needs",
        "https://docs.stackra.figentra.com",
      ].join("\n"),
      "info",
      "Next",
    );
    return {
      directory,
      name,
      scope,
      edition,
      profile: this.profile,
      files: files.size,
      generated,
      git: gitStarted,
      hooks,
    };
  }

  /** The starter: `--starter`, else the registry's at the CLI's version, else its latest. */
  private async readStarter(cwd: string, version: string): Promise<Map<string, Uint8Array>> {
    if (this.starter !== undefined) return readStarter(resolve(cwd, this.starter));
    const client = httpCatalogueClient({
      origin: registryOrigin(cwd, undefined),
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
