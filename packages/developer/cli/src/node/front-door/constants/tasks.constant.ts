/**
 * Stackra file contract:
 * Purpose: `TASKS`, the built-in tasks of a created app: one entry per root `package.json` script that runs a tool
 *          (template `starter/minimal/package.json` at origin/main `20a177a`), plus `install`, each with the program
 *          and arguments that script runs today, so `stackra <task>` and `pnpm run <task>` do the same work. The
 *          scripts that already call a `stackra` command (`dev`, `gen`, `gen:check`, `verify`, `validate`, `new`,
 *          `structure`, `doctor`, `db:*`) are commands of their own and are not repeated here.
 * Boundary: data only. A task wraps a TASK, never a bare tool: `stackra x <tool>` is the escape hatch for a tool. A
 *           program is found in the workspace root's `node_modules/.bin` only, except the two marked `from: "system"`.
 *           Keep the arguments equal to the template's scripts until the template drops them (A51); an app that
 *           wants another tool sets `package.json` `stackra.tasks.<name>` instead of editing this list.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 items A45 (rules 1 and 2) and A51; lesson L103 (`doctor` and `sbom` are
 *                     pnpm's own commands, so a task must never depend on `pnpm <name>` reaching a script).
 */
import type { TaskDefinition } from "#node/front-door/types/task-definition.type";

/** The file types the template's `spell` script checks (template origin/main `20a177a`). */
const SPELL_GLOB = "**/*.{md,mdx,ts,tsx,css,html,txt,yaml,yml,mjs,sh,json,jsonc,json5,toml}";

/** Every task of a created app, in the order `stackra --help` lists them. */
export const TASKS: readonly TaskDefinition[] = [
  {
    name: "install",
    summary: "Install the app's packages; pnpm then runs its prepare script (git hooks, MCP sync)",
    command: "pnpm",
    args: ["install"],
    aliases: ["i"],
    // pnpm installs node_modules, so it can never come from there: the app pins it (`packageManager`, mise.toml).
    from: "system",
    answeredBy: "wrapper",
  },
  // The four member tool commands fan out through Turborepo at the workspace root (`toolCommand`); listing them here
  // puts their root command in the same table, so the printed command line applies to them too. An app's override does
  // not: each member's own script already answers `turbo run <task>`.
  {
    name: "build",
    summary: "Build every member",
    command: "turbo",
    args: ["run", "build"],
    answeredBy: "member",
  },
  {
    name: "typecheck",
    summary: "Type-check every member",
    command: "turbo",
    args: ["run", "typecheck"],
    answeredBy: "member",
  },
  {
    name: "lint",
    summary: "Lint every member",
    command: "turbo",
    args: ["run", "lint"],
    answeredBy: "member",
  },
  {
    name: "test",
    summary: "Run every member's unit tests",
    command: "turbo",
    args: ["run", "test"],
    answeredBy: "member",
  },
  {
    name: "test:int",
    summary: "Run every member's integration tests",
    command: "turbo",
    args: ["run", "test:int"],
    answeredBy: "wrapper",
  },
  {
    name: "test:coverage",
    summary: "Run every member's unit tests with coverage",
    command: "turbo",
    args: ["run", "test:coverage"],
    answeredBy: "wrapper",
  },
  {
    name: "test:e2e",
    summary: "Run every member's end-to-end tests",
    command: "turbo",
    args: ["run", "test:e2e"],
    answeredBy: "wrapper",
  },
  {
    name: "lint:root",
    summary: "Lint the root scripts that belong to no member",
    command: "oxlint",
    // The app's own folders: a folder the app lacks is skipped by the flag, as in the template's script.
    args: [
      "-c",
      ".oxlintrc.jsonc",
      "--no-error-on-unmatched-pattern",
      ".github/scripts",
      ".agents",
      ".opencode",
    ],
    answeredBy: "wrapper",
  },
  {
    name: "format",
    summary: "Format every file",
    command: "oxfmt",
    args: ["--write", "."],
    answeredBy: "wrapper",
  },
  {
    name: "format:check",
    summary: "List the files that are not formatted, and fail when there is one",
    command: "oxfmt",
    args: ["--check", "."],
    answeredBy: "wrapper",
  },
  {
    name: "spell",
    summary: "Check the spelling of every checked file type",
    command: "cspell",
    // No shell runs this, so the glob reaches cspell as one argument and cspell expands it itself.
    args: ["lint", "--no-progress", "--dot", "--gitignore", SPELL_GLOB],
    answeredBy: "wrapper",
  },
  {
    // The root script is `secrets:scan`; the command is one word because the `secrets:` namespace is kept free of
    // commands (ADR 0282 decision 4: no Figentra-internal secrets operation in the CLI; the COMMANDS test guards it).
    name: "secrets-scan",
    summary: "Scan the git history for committed secrets (values are redacted)",
    command: "gitleaks",
    args: ["git", ".", "--config", ".gitleaks.toml", "--no-banner", "--redact"],
    // A Go binary with no npm package: the app pins it in mise.toml.
    from: "system",
    answeredBy: "wrapper",
  },
  {
    name: "clean",
    summary: "Remove every member's build output",
    command: "turbo",
    args: ["run", "clean"],
    answeredBy: "wrapper",
  },
];
