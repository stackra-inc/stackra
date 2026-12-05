/**
 * Stackra file contract:
 * Purpose: unit tests of `openEncoreMcp`: the server starts in the folder that holds the app file gen wrote and never at
 *          the repository root (V15); the app id comes from that file, an empty or missing id leaves `--app` out, and
 *          the runway file is not read; the search order, its skipped folders and its refusal to follow links; and every
 *          path that does not start (no app file, an unreadable one, a missing engine binary) is `null` with one line
 *          that says why and names no engine.
 * Boundary: test only; writes throwaway repositories in the OS temp directory. `node:child_process` is mocked, and the
 *           mock calls the real `spawn` unless a test overrides it, so the missing-binary case (an emptied PATH) runs
 *           the real path and no real engine ever starts.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (decision 5); R-29; ADR 0296 (no engine block in the runway).
 */
import type * as ChildProcess from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

// The real `spawn`, kept so the mock can fall back to it.
const { spawn: realSpawn } = await vi.importActual<typeof ChildProcess>("node:child_process");

// The spawn is replaced so a test reads what it was given; the other exports stay real.
const spawnMock = vi.hoisted(() => vi.fn());
vi.mock("node:child_process", async (importOriginal) => ({
  ...(await importOriginal<typeof ChildProcess>()),
  spawn: spawnMock,
}));

import { openEncoreMcp } from "#node/functions/open-encore-mcp.function";

let root: string;
let path: string | undefined;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-mcp-"));
  path = process.env["PATH"];
  // The default is the real spawn; a test that wants to read the arguments replaces it with `capture()`.
  spawnMock.mockImplementation((...args: Parameters<typeof realSpawn>) => realSpawn(...args));
});

afterEach(() => {
  spawnMock.mockReset();
  process.env["PATH"] = path;
  vi.restoreAllMocks();
  rmSync(root, { recursive: true, force: true });
});

/** Writes the app file gen writes (`{ id, lang }`, or the given text) in `<root>/<segments>`; returns that folder. */
function appFile(
  segments: string[],
  text = '{ "id": "acme-platform", "lang": "typescript" }\n',
): string {
  const folder = join(root, ...segments);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "encore.app"), text);
  return folder;
}

/** Makes the spawn stop the run after recording its arguments; returns what it was given and the standard error. */
function capture(): { calls: () => [string, string[], { cwd: string }]; stderr: () => string[] } {
  spawnMock.mockImplementation(() => {
    throw new Error("stop here");
  });
  const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
  return {
    calls: () => spawnMock.mock.calls[0] as [string, string[], { cwd: string }],
    stderr: () => stderr.mock.calls.map((call) => String(call[0])),
  };
}

describe("openEncoreMcp", () => {
  it("spawns in the folder that holds the app file, never at the repository root (V15)", async () => {
    // A stray file at the root (gen refuses it) is not chosen; the first member in name order is.
    writeFileSync(join(root, "encore.app"), '{ "id": "stray" }\n');
    const sales = appFile(["services", "sales"]);
    appFile(["services", "stock"]);
    const seen = capture();

    await expect(openEncoreMcp(root, "1.0.0")).resolves.toBeNull();
    const [command, args, options] = seen.calls();
    expect(command).toBe("encore");
    expect(options.cwd).toBe(sales);
    expect(options.cwd).not.toBe(root);
    // Without the runway file: nothing read there (none exists), and the id is the app file's.
    expect(args).toEqual(["mcp", "run", "--app=acme-platform"]);
  });

  it("reads the app id from the app file: present, empty, missing, and with comments", async () => {
    const cases: Array<[string, string[]]> = [
      ['{ "id": "acme-platform" }', ["mcp", "run", "--app=acme-platform"]],
      ['{ "id": "", "lang": "typescript" }', ["mcp", "run"]],
      ['{ "lang": "typescript" }', ["mcp", "run"]],
      ['{ "id": 7 }', ["mcp", "run"]],
      // An authored file may carry comments: it is not JSON, and the id is still read.
      [
        '// the app\n{ "id": "authored-id", /* kept */ "lang": "typescript" }',
        ["mcp", "run", "--app=authored-id"],
      ],
    ];
    for (const [text, expected] of cases) {
      rmSync(join(root, "services"), { recursive: true, force: true });
      appFile(["services", "sales"], text);
      const seen = capture();
      await openEncoreMcp(root, "1.0.0");
      expect(seen.calls()[1]).toEqual(expected);
      spawnMock.mockClear();
    }
  });

  it("does not read the runway file at all", async () => {
    // A runway with an engine block and a different id is ignored; the app file's id wins.
    writeFileSync(
      join(root, "runway.yaml"),
      "version: 3\nproject: acme\nenvironments: {}\nproviders:\n  encore:\n    app: from-runway\n",
    );
    appFile(["services", "sales"]);
    const seen = capture();

    await openEncoreMcp(root, "1.0.0");
    expect(seen.calls()[1]).toEqual(["mcp", "run", "--app=acme-platform"]);
  });

  it("spawns in the shared app folder when the members sit inside an existing app", async () => {
    const host = appFile(["services"]);
    mkdirSync(join(host, "sales"), { recursive: true });
    const seen = capture();

    await openEncoreMcp(root, "1.0.0");
    expect(seen.calls()[2].cwd).toBe(host);
  });

  it("looks level by level: a member's own file wins over a deeper one in an earlier folder", async () => {
    appFile(["services", "a", "x"]);
    const b = appFile(["services", "b"]);
    const seen = capture();

    await openEncoreMcp(root, "1.0.0");
    // `services/b` is at the second level, `services/a/x` at the third: level order, not path order.
    expect(seen.calls()[2].cwd).toBe(b);
  });

  it("skips dot folders, node_modules, gen's folders and symbolic links", async () => {
    appFile(["services", ".cache"]);
    appFile(["services", "node_modules"]);
    appFile(["services", "stackra-encore"]);
    appFile(["services", "encore.gen"]);
    // A linked member holds a file but is never searched.
    const elsewhere = appFile(["elsewhere"]);
    mkdirSync(join(root, "services"), { recursive: true });
    symlinkSync(elsewhere, join(root, "services", "linked"));
    const real = appFile(["services", "zeta"]);
    const seen = capture();

    await openEncoreMcp(root, "1.0.0");
    expect(seen.calls()[2].cwd).toBe(real);
  });

  it("does not follow a linked services folder", async () => {
    const elsewhere = appFile(["elsewhere", "sales"]);
    symlinkSync(join(elsewhere, ".."), join(root, "services"));
    const seen = capture();

    await expect(openEncoreMcp(root, "1.0.0")).resolves.toBeNull();
    expect(spawnMock).not.toHaveBeenCalled();
    expect(seen.stderr()[0]).toContain("no app file found");
  });

  it("is null, naming the folder and saying to run `stackra gen`, when there is no app file", async () => {
    // A root runway alone is no app: nothing starts, and the line says why.
    writeFileSync(join(root, "runway.yaml"), "version: 3\nproject: acme\nenvironments: {}\n");
    const seen = capture();

    await expect(openEncoreMcp(root, "1.0.0")).resolves.toBeNull();
    expect(spawnMock).not.toHaveBeenCalled();
    const lines = seen.stderr();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^stackra mcp: the local engine tools are unavailable: /);
    expect(lines[0]).toContain(join(root, "services"));
    expect(lines[0]).toContain("stackra gen");
    // New user-facing text never names the engine.
    expect(lines[0]).not.toMatch(/encore/i);
  });

  it("is null, saying why, when the app file cannot be read", async () => {
    // A folder where the file should be: `existsSync` is true and reading it fails.
    const folder = join(root, "services", "sales");
    mkdirSync(join(folder, "encore.app"), { recursive: true });
    const seen = capture();

    await expect(openEncoreMcp(root, "1.0.0")).resolves.toBeNull();
    expect(spawnMock).not.toHaveBeenCalled();
    expect(seen.stderr()[0]).toMatch(/^stackra mcp: the local engine tools are unavailable: /);
    expect(seen.stderr()[0]).toContain(`the app file in ${folder} cannot be read (EISDIR)`);
    expect(seen.stderr()[0]).not.toMatch(/encore/i);
  });

  it("is null, saying why, when the engine binary cannot start (the real spawn, an empty PATH)", async () => {
    appFile(["services", "sales"]);
    process.env["PATH"] = root;
    const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);

    await expect(openEncoreMcp(root, "1.0.0")).resolves.toBeNull();
    // The real spawn ran (the default mock), not a stub.
    expect(spawnMock).toHaveBeenCalledTimes(1);
    const line = String(stderr.mock.calls[0]?.[0]);
    expect(line).toMatch(/^stackra mcp: the local engine tools are unavailable: /);
    expect(line).not.toMatch(/encore/i);
  });
});
