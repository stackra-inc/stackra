/**
 * Stackra file contract:
 * Purpose: unit tests of `CreateCommand` run with no one to answer (STA-3624): every question it can ask is answered by
 *          a flag, so a terminal run given all of them asks nothing; `--yes` answers the doctor's "create anyway?" too,
 *          so a terminal run with `--yes` never stops on the machine check; a run with no terminal asks nothing at all,
 *          the doctor's question included, and still creates the app; `--registry` names the registry the app's
 *          `.npmrc` maps (the default unchanged without it); a `--registry` that is not a URL exits 2 before any
 *          question or file; and every child step runs with the tools' "do not ask" switches (`NO_PROMPT_ENV`). The doctor is a stub that always finds something, so its question is always due.
 * Boundary: test only; the starter is a stub, the folder a temporary one, the doctor and every child process scripted.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0515; STA-1730 spec FR-023 (no prompt without a terminal);
 *                     STA-3624 (a fully non-interactive `stackra create`).
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { MemoryProcessRunnerDriver, runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { CreateCommand } from "#node/commands/create.command";
import { NO_PROMPT_ENV } from "#node/create/constants/no-prompt-env.constant";

const encoder = new TextEncoder();

vi.mock("#node/create/functions/read-starter.function", () => ({
  readStarter: () =>
    new Map<string, Uint8Array>([
      [
        "stackra.starter.yaml",
        encoder.encode("version: 1\nrename: []\nprofiles:\n  minimal:\n    include: ['*']\n"),
      ],
      ["package.json", encoder.encode('{"name":"acme"}')],
    ]),
}));

// The machine check always finds something missing, so the doctor's "create anyway?" is always due.
vi.mock("#node/doctor/functions/doctor-checks.function", () => ({
  doctorChecks: async () => [
    { name: "docker", status: "fail", detail: "not found", fix: "install Docker" },
  ],
}));

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-create-headless-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

/** Only the files: no install, no repository; the doctor stays on. */
const filesOnly = ["create", "app", "--starter", "starter", "--no-install", "--no-git"];

/** Every question `create` asks, answered by its flag. */
const everyAnswer = [
  "--name",
  "shop",
  "--scope",
  "@acme",
  "--edition",
  "free",
  "--pm",
  "pnpm",
  "--description",
  "A shop",
  "--licence",
  "MIT",
  "--author",
  "Ada <ada@example.com>",
  "--repository",
  "acme",
  "--region",
  "eu",
  "--profile",
  "minimal",
  "--target",
  "workers",
];

describe("CreateCommand without anyone to answer (STA-3624)", () => {
  it("asks nothing in a terminal when every question is a flag and the doctor is off", async () => {
    const result = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, ...everyAnswer, "--no-doctor"],
      { cwd: root, answers: [] },
    );
    expect(result.asked).toEqual([]);
    expect(result.exitCode).toBe(0);
    // The flags' answers land in the root package.json. Its `name` stays the starter's here: `--name` reaches the
    // files through the starter's `rename` list, and this starter's is empty.
    expect(JSON.parse(readFileSync(join(root, "app", "package.json"), "utf8"))).toMatchObject({
      description: "A shop",
      license: "MIT",
      author: "Ada <ada@example.com>",
    });
  });

  it("does not ask the doctor's question in a terminal with --yes, and creates the app", async () => {
    const result = await runCommandForTest([CreateCommand], [...filesOnly, "--yes"], {
      cwd: root,
      answers: [],
    });
    expect(result.asked).toEqual([]);
    expect(result.exitCode).toBe(0);
    // The findings are still shown; only the question is answered.
    expect(result.stdout).toContain("docker");
    expect(existsSync(join(root, "app", "package.json"))).toBe(true);
  });

  it("asks nothing at all without a terminal, the doctor's question included", async () => {
    // No `answers`: the run has no terminal, so the console's prompter takes every default.
    const result = await runCommandForTest([CreateCommand], filesOnly, { cwd: root });
    expect(result.asked).toEqual([]);
    expect(result.exitCode).toBe(0);
    expect(existsSync(join(root, "app", "package.json"))).toBe(true);
  });

  it("maps the Stackra scopes to --registry in the app's .npmrc", async () => {
    const result = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, "--yes", "--registry", "https://registry.example.test"],
      { cwd: root },
    );
    expect(result.exitCode).toBe(0);
    expect(readFileSync(join(root, "app", ".npmrc"), "utf8")).toBe(
      "@stackra:registry=https://registry.example.test/\n@stackra-pro:registry=https://registry.example.test/\n",
    );
  });

  it("refuses a --registry that is not a URL as a usage error, before any question or file", async () => {
    const result = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, "--registry", "not a url"],
      { cwd: root, answers: [] },
    );
    expect(result.exitCode).toBe(2);
    expect(result.asked).toEqual([]);
    expect(result.stderr).toContain("the registry is not a URL");
    expect(existsSync(join(root, "app"))).toBe(false);
  });

  it("runs every child step with the tools' do-not-ask switches, since none gets standard input", async () => {
    const process = new MemoryProcessRunnerDriver()
      .on("git init -q")
      .on("git add -A")
      .on("git commit -q -m chore: create the app with stackra create");
    const result = await runCommandForTest(
      [CreateCommand],
      ["create", "app", "--starter", "starter", "--no-install", "--yes"],
      { cwd: root, process },
    );
    expect(result.exitCode).toBe(0);
    expect(process.calls.length).toBeGreaterThan(0);
    for (const call of process.calls) expect(call.env).toEqual(NO_PROMPT_ENV);
    expect(NO_PROMPT_ENV).toEqual({
      COREPACK_ENABLE_DOWNLOAD_PROMPT: "0",
      GIT_TERMINAL_PROMPT: "0",
    });
  });
});
