/**
 * Stackra file contract:
 * Purpose: unit tests of `ensureWorkspaceCatalogs`: the missing PGlite entries written into a workspace's
 *          `pnpm-workspace.yaml` (STA-3472), a dry run that reports them and writes nothing, an untouched file when
 *          every entry is there, and nothing at all for a folder with no workspace file.
 * Boundary: test only; writes a throwaway workspace in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3462; STA-3472.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { ensureWorkspaceCatalogs } from "#node/functions/ensure-workspace-catalogs.function";

let root: string;

/** The workspace file of the throwaway root. */
const workspaceFile = (): string => join(root, "pnpm-workspace.yaml");

/** The three PGlite test peers, as a `--data` service names them. */
const PGLITE = {
  "@electric-sql/pglite": "catalog:",
  "@electric-sql/pglite-pgvector": "catalog:",
  "@mikro-orm/pglite": "catalog:",
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-catalogs-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe(ensureWorkspaceCatalogs, () => {
  it("writes the missing entries into pnpm-workspace.yaml and says what it added", () => {
    writeFileSync(
      workspaceFile(),
      "packages:\n  - services/*\ncatalogs:\n  default:\n    zod: 4.6.7\n",
    );
    const result = ensureWorkspaceCatalogs({ root, dependencies: PGLITE });
    expect(result.added).toHaveLength(3);
    expect(result.unknown).toEqual([]);
    const written = readFileSync(workspaceFile(), "utf8");
    for (const name of Object.keys(PGLITE)) expect(written).toContain(`"${name}":`);
    // A second run finds them all and leaves the file as it is.
    expect(ensureWorkspaceCatalogs({ root, dependencies: PGLITE }).added).toEqual([]);
    expect(readFileSync(workspaceFile(), "utf8")).toBe(written);
  });

  it("reports and writes nothing on a dry run", () => {
    const source = "packages:\n  - services/*\n";
    writeFileSync(workspaceFile(), source);
    const result = ensureWorkspaceCatalogs({ root, dependencies: PGLITE, dryRun: true });
    expect(result.added).toHaveLength(3);
    expect(readFileSync(workspaceFile(), "utf8")).toBe(source);
  });

  it("does nothing in a folder with no workspace file", () => {
    expect(ensureWorkspaceCatalogs({ root, dependencies: PGLITE })).toEqual({
      added: [],
      unknown: [],
    });
    expect(existsSync(workspaceFile())).toBe(false);
  });
});
