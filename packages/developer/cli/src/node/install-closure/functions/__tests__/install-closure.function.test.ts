/**
 * Stackra file contract:
 * Purpose: unit tests of `installClosure` on a small workspace (members, external snapshots, aliases, required and
 *          optional peers, an unresolved dependency), and the CLI's install guard (STA-3917): on this repository,
 *          `@stackra/cli`'s production closure holds no package of a forbidden category (the app runtime) and stays
 *          within `CLI_INSTALL_BUDGET.packages`.
 * Boundary: test only; the small workspace is a temporary folder, the guard reads this repository's lockfile.
 * Runtime: node (vitest)
 *          The same guard holds the developer tools a member installs beside it, `@stackra/runway` and
 *          `@stackra/vite-plugin`, to `TOOLING_INSTALL_BUDGETS` (STA-3931).
 * Governing contract: ADR 0022; ADR 0282 (decision 3: the CLI; amendment of 2026-12-09: the slim CLI); ADR 0003
 *                     (amendment of 2026-12-09: tooling never installs a runtime package); STA-3917, STA-3931.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { CLI_INSTALL_BUDGET } from "#node/install-closure/constants/cli-install-budget.constant";
import { TOOLING_INSTALL_BUDGETS } from "#node/install-closure/constants/tooling-install-budgets.constant";
import { installClosure } from "#node/install-closure/functions/install-closure.function";

/** This repository's root: the CLI package lives at `packages/developer/cli`. */
const REPO_ROOT = resolve(import.meta.dirname, "../../../../../../../..");

/** The lockfile of the small workspace: the package manager's document first, as pnpm writes it. */
const LOCK = `---
lockfileVersion: '9.0'
importers:
  .:
    configDependencies: {}
---
lockfileVersion: '9.0'
importers:
  .: {}
  packages/a:
    dependencies:
      b:
        specifier: workspace:*
        version: link:../b
      left:
        specifier: ^1.0.0
        version: 1.0.0
      ts6:
        specifier: npm:typescript@6.0.3
        version: typescript@6.0.3
      peer-needed:
        specifier: ^2.0.0
        version: 2.0.0
    devDependencies:
      dev-only:
        specifier: ^1.0.0
        version: 1.0.0
  packages/b:
    dependencies:
      right:
        specifier: ^1.0.0
        version: 1.0.0(left@1.0.0)
snapshots:
  left@1.0.0:
    dependencies:
      leaf: 3.0.0
  leaf@3.0.0: {}
  right@1.0.0(left@1.0.0):
    dependencies:
      left: 1.0.0
    optionalDependencies:
      binary-linux: 1.0.0
  binary-linux@1.0.0:
    optional: true
  typescript@6.0.3: {}
  peer-needed@2.0.0: {}
  dev-only@1.0.0: {}
`;

let root = "";

/** Writes a member's `package.json`. */
function member(folder: string, manifest: Record<string, unknown>): void {
  mkdirSync(join(root, folder), { recursive: true });
  writeFileSync(join(root, folder, "package.json"), `${JSON.stringify(manifest)}\n`);
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-install-closure-"));
  writeFileSync(join(root, "pnpm-lock.yaml"), LOCK);
  member("packages/a", {
    name: "a",
    dependencies: { b: "workspace:*", left: "^1.0.0", ts6: "npm:typescript@6.0.3" },
    peerDependencies: { "peer-needed": "^2.0.0", "peer-optional": "^1.0.0" },
    peerDependenciesMeta: { "peer-optional": { optional: true } },
    devDependencies: { "dev-only": "^1.0.0" },
    stackra: { category: "developer" },
  });
  member("packages/b", {
    name: "b",
    dependencies: { right: "^1.0.0" },
    stackra: { category: "runtime" },
  });
  // A template's package.json is not a member: the lockfile does not install it.
  member("packages/a/templates/starter", { name: "b", dependencies: { nowhere: "^1.0.0" } });
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("installClosure", () => {
  it("follows members, snapshots, aliases and required peers, but no dev dependency or optional peer", () => {
    const closure = installClosure(root, "a");
    expect([...closure.workspace]).toEqual([
      ["a", "developer"],
      ["b", "runtime"],
    ]);
    expect([...closure.external].sort()).toEqual([
      "binary-linux@1.0.0",
      "leaf@3.0.0",
      "left@1.0.0",
      "peer-needed@2.0.0",
      "right@1.0.0(left@1.0.0)",
      "typescript@6.0.3",
    ]);
    expect(closure.total).toBe(8);
  });

  it("throws for a package outside the workspace and for a dependency the lockfile does not resolve", () => {
    expect(() => installClosure(root, "nope")).toThrow("nope is not a workspace package");
    member("packages/b", { name: "b", dependencies: { missing: "^1.0.0" } });
    expect(() => installClosure(root, "a")).toThrow("does not resolve missing for b");
  });
});

describe("the @stackra/cli install guard (STA-3917)", () => {
  const closure = installClosure(REPO_ROOT, "@stackra/cli");

  it("installs no package of a forbidden category: runtime packages load from the member", () => {
    const categories: readonly string[] = CLI_INSTALL_BUDGET.forbiddenCategories;
    const forbidden = [...closure.workspace]
      .filter(([, category]) => category !== undefined && categories.includes(category))
      .map(([name]) => name);
    expect(forbidden).toEqual([]);
  });

  it("stays within the package budget", () => {
    expect(closure.total).toBeLessThanOrEqual(CLI_INSTALL_BUDGET.packages);
  });
});

describe.each(Object.entries(TOOLING_INSTALL_BUDGETS))(
  "the %s install guard (STA-3931)",
  (name, budget) => {
    const closure = installClosure(REPO_ROOT, name);

    it("installs no package of a forbidden category: a type it shares with a runtime lives in contracts", () => {
      const forbidden = [...closure.workspace]
        .filter(
          ([, category]) => category !== undefined && budget.forbiddenCategories.includes(category),
        )
        .map(([found]) => found);
      expect(forbidden).toEqual([]);
    });

    it("stays within the package budget", () => {
      expect(
        closure.total,
        `${name}: ${closure.workspace.size} workspace + ${closure.external.size} external packages`,
      ).toBeLessThanOrEqual(budget.packages);
    });
  },
);
