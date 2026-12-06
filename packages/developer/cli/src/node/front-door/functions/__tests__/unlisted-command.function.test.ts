/**
 * Stackra file contract:
 * Purpose: unit tests of `unlistedCommand` and the root help page it fits, on workspaces written to a temp folder: the
 *          app `stackra create` makes (its minimal profile) shows no core-repository check, no script command and no
 *          command whose fit it lacks, and a last line counts them and names `stackra help --all`; `help --all` lists
 *          them and drops the line; a product with surfaces and a mobile app shows smoke, preview serve, the mobile
 *          onboarding and the mobile build checks; a package or a seed-packs folder brings its commands; the core
 *          repository shows its own checks but still no script command; a left-out command still runs its help by
 *          name; an unreadable workspace counts as a plain app; and the workspace is read on the first question.
 * Boundary: test only; runs `runCli` in-process on fixture folders, never a tool; every folder is removed after.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); amendment 2026-12-04 item A45 (the front door); STA-2872.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { readCommand } from "@stackra/console";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { COMMANDS } from "#node/constants/commands.constant";
import { REPOSITORY_COMMANDS } from "#node/front-door/constants/repository-commands.constant";
import { SCRIPT_COMMANDS } from "#node/front-door/constants/script-commands.constant";
import { unlistedCommand } from "#node/front-door/functions/unlisted-command.function";
import { captureIo } from "#node/functions/capture-io.function";
import { runCli } from "#node/functions/run-cli.function";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-root-help-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** Writes `text` (an object is written as JSON) at `path` under the fixture root. */
function write(path: string, text: string | object): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), typeof text === "string" ? text : JSON.stringify(text));
}

/** The workspace `stackra create` writes (the template's minimal profile): a web console and one service. */
function minimalApp(): void {
  write("pnpm-workspace.yaml", "packages:\n  - apps/*\n  - packages/*/*\n  - services/*\n");
  write("package.json", { name: "acme-platform", private: true, scripts: { dev: "stackra dev" } });
  write("runway.yaml", "version: 3\nproject: acme-platform\n");
  write("apps/console/package.json", {
    name: "@acme/console",
    dependencies: { "@stackra/app": "catalog:", "@stackra/navigation": "catalog:" },
  });
  write("services/example/package.json", {
    name: "@acme/service-example",
    stackra: { tier: "service" },
    dependencies: {
      "@stackra/actions": "catalog:",
      "@stackra/app": "catalog:",
      "@stackra/database": "catalog:",
      "@stackra/iam": "catalog:",
      "@stackra/queue": "catalog:",
    },
  });
}

/** The root help page `args` prints in `cwd`. */
async function page(args: string[] = [], cwd = root): Promise<string> {
  const { io, output } = captureIo();
  expect(await runCli(args, io, { cwd })).toBe(0);
  return output();
}

/** The command names on a page: the first word of each indented row, before an alias. */
const rows = (text: string): string[] =>
  text
    .split("\n")
    .flatMap((line) => /^ {2}([^\s,]+)/u.exec(line)?.[1] ?? [])
    .filter((name) => name !== "stackra");

/** The last line of a page that left commands out. */
const HINT =
  /\n\d+ more commands? for other workspaces and scripts: "stackra help --all" lists every command\.\n/u;

describe("the root help page in an app", () => {
  it("leaves out the core repository's checks, the script commands and the unused fits, and counts them", async () => {
    minimalApp();
    const text = await page([], join(root, "services/example"));
    const names = rows(text);
    for (const name of [...REPOSITORY_COMMANDS, ...SCRIPT_COMMANDS])
      expect(names, name).not.toContain(name);
    for (const name of ["smoke", "preview:serve", "search:status", "settings:diff", "seed-pack"])
      expect(names, name).not.toContain(name);
    // The service depends on @stackra/iam, so the operator bootstrap fits.
    expect(names).toEqual(
      expect.arrayContaining(["gen", "dev", "check", "x", "ops:bootstrap-operator"]),
    );
    expect(text).toMatch(HINT);
  });

  it("lists every command with help --all, and drops the count line", async () => {
    minimalApp();
    for (const args of [
      ["help", "--all"],
      ["--help", "--all"],
    ]) {
      const text = await page(args);
      expect(rows(text)).toEqual(
        expect.arrayContaining([...REPOSITORY_COMMANDS, ...SCRIPT_COMMANDS, "smoke", "seed-pack"]),
      );
      expect(text).not.toMatch(HINT);
    }
  });

  it("still runs a left-out command's help by name", async () => {
    minimalApp();
    for (const name of ["cycles", "mcp:sync", "smoke"]) {
      const command = COMMANDS.find((found) => readCommand(found).name === name);
      expect(command, name).toBeDefined();
      const { io, output } = captureIo();
      expect(await runCli([name, "--help"], io, { cwd: root }), name).toBe(0);
      expect(output(), name).toContain(
        command === undefined ? name : readCommand(command).description,
      );
    }
  });
});

describe("the root help page by what the workspace uses", () => {
  it("shows smoke, preview serve, the mobile onboarding and the mobile build checks for a product", async () => {
    minimalApp();
    write(
      "runway.yaml",
      "version: 3\nproject: acme-platform\nsurfaces:\n  landing:\n    kind: web\nmobile:\n  app:\n    bundle: com.acme\n",
    );
    expect(rows(await page())).toEqual(
      expect.arrayContaining([
        "smoke",
        "preview:serve",
        "mobile:onboard",
        "eas-preflight",
        "app-native-deps",
      ]),
    );
  });

  it("shows the search, settings and audit commands with their packages, and seed-pack with seed packs", async () => {
    minimalApp();
    write("services/example/package.json", {
      name: "@acme/service-example",
      dependencies: { "@stackra/search": "catalog:", "@stackra/settings": "catalog:" },
      devDependencies: { "@stackra/audit": "catalog:" },
    });
    write("seed-packs/acme/seed-pack.yaml", "version: 1\n");
    expect(rows(await page())).toEqual(
      expect.arrayContaining([
        "search:reindex",
        "search:status",
        "settings:apply",
        "settings:diff",
        "audit:verify",
        "seed-pack",
      ]),
    );
  });

  it("shows the core repository its own checks, but no script command", async () => {
    minimalApp();
    write("packages/developer/cli/package.json", { name: "@stackra/cli" });
    const text = await page();
    expect(rows(text)).toEqual(expect.arrayContaining([...REPOSITORY_COMMANDS, "smoke"]));
    for (const name of SCRIPT_COMMANDS) expect(rows(text), name).not.toContain(name);
    expect(text).toMatch(HINT);
  });
});

describe("unlistedCommand", () => {
  it("counts an unreadable workspace as an app with none of the fits", () => {
    write("pnpm-workspace.yaml", "packages:\n  - services/*\n");
    write("package.json", "{ not json");
    const unlisted = unlistedCommand(root);
    expect(unlisted("cycles")).toBe(true);
    expect(unlisted("search:status")).toBe(true);
    expect(unlisted("mcp")).toBe(true);
    expect(unlisted("gen")).toBe(false);
  });

  it("reads the workspace on the first question, not when it is made", () => {
    const unlisted = unlistedCommand(root);
    minimalApp();
    write("packages/developer/cli/package.json", { name: "@stackra/cli" });
    expect(unlisted("cycles")).toBe(false);
  });
});
