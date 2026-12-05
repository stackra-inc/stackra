/**
 * Stackra file contract:
 * Purpose: proves a package fresh from `stackra new package <name> --entries …` (the `tools/scaffold/templates` path)
 *          passes core's own checks with no edits (lesson L156): oxlint with the repository's config, gen's rule for
 *          the root tool configs (an authored `tsdown.config.ts` imports `./.stackra/tsdown.config`; no authored
 *          `vitest.config.ts`, which core's `.gitignore` hides and gen writes as its shim), no kind file whose class
 *          extends no kind base (gen's `kind_unregistered_base`, oxlint's `base-matches-suffix`), and the member,
 *          metadata, file and import rules `stackra validate --repository` runs on each member.
 * Boundary: the unit-level stand-in for a full run. It renders into a temp folder and runs oxlint there (the one
 *           tool that needs no install); gen and tsc need the member installed in the workspace, so their rules are
 *           checked through the same predicates and the full run is the lane's proof, not this suite's.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0126 (member shapes and scaffold templates); ADR 0295
 *                     (decision 5: gen writes the tool configs); ADR 0233; lesson L156; STA-3262.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { test } from "@stackra/testing";

import {
  checkImports,
  checkMember,
  checkMemberFiles,
  checkMemberMetadata,
  stripJsonc,
  type PackageManifest,
} from "@stackra/repo-checks/node";

import { scaffold } from "#node/scaffold/functions/scaffold.function";

/** The core checkout this suite runs in: the templates, the oxlint config and the root LICENSE come from it. */
const ROOT = fileURLToPath(new URL("../../../../../../../../", import.meta.url));
/** The oxlint binary the CLI package installs. */
const OXLINT = fileURLToPath(new URL("../../../../../node_modules/.bin/oxlint", import.meta.url));
/** The pattern gen accepts as "this authored root config loads the generated one" (generate.function.ts). */
const mergesGenerated = (tool: string, source: string): boolean =>
  new RegExp(`["']\\./\\.stackra/${tool}\\.config(?:\\.ts)?["']`).test(source);

/** Every file under `dir`, relative to it. */
function filesOf(dir: string, at = dir): string[] {
  return readdirSync(at).flatMap((name) => {
    const path = join(at, name);
    return statSync(path).isDirectory() ? filesOf(dir, path) : [relative(dir, path)];
  });
}

/** A package rendered as `stackra new` writes it, formatted, into a temp repository root. */
function freshPackage(extra: { readonly entries?: string; readonly data?: boolean } = {}) {
  const made = scaffold({
    kind: "package",
    name: "loyalty-kit",
    category: "commerce",
    description: "Loyalty points for a shop.",
    summary: "Reach for it to award and spend loyalty points.",
    home: ROOT,
    root: mkdtempSync(join(tmpdir(), "scaffold-core-")),
    ...extra,
  });
  return { ...made, files: filesOf(made.dest) };
}

test("gen keeps the root tool configs of a fresh package (L156)", () => {
  const { dest, files } = freshPackage({ entries: "react,native", data: true });
  // core's .gitignore hides packages/*/*/vitest.config.ts: gen's shim belongs there, not an authored file.
  assert.ok(!files.includes("vitest.config.ts"), "an authored vitest.config.ts is written");
  for (const tool of ["tsdown", "vitest"]) {
    const config = `${tool}.config.ts`;
    if (!files.includes(config)) continue;
    assert.ok(
      mergesGenerated(tool, readFileSync(join(dest, config), "utf8")),
      `${config} does not import ./.stackra/${tool}.config, so gen refuses it (shim_authored)`,
    );
  }
});

test("a fresh package writes no config class or root module without its kind base (L156)", () => {
  const { files } = freshPackage();
  // The CLI's own packageTemplate writes neither: a member with no root module is one module keyed by its folder.
  const stubs = files.filter((file) => /^src\/.*\.(config|module)\.ts$/.test(file));
  assert.deepEqual(stubs, []);
});

test("oxlint passes a fresh package with the repository's config (L156)", () => {
  const { dest } = freshPackage({ entries: "react,native", data: true });
  let output = "";
  try {
    output = execFileSync(OXLINT, ["-c", join(ROOT, ".oxlintrc.jsonc"), dest], {
      encoding: "utf8",
    });
  } catch (error) {
    assert.fail(
      `oxlint refused the fresh package:\n${String((error as { stdout?: string }).stdout)}`,
    );
  }
  assert.doesNotMatch(output, /error|warning/i);
});

test("validate's member, file and import rules pass a fresh package (L156)", () => {
  const { dest, rel, files } = freshPackage({ entries: "react", data: true });
  const pkg = JSON.parse(readFileSync(join(dest, "package.json"), "utf8")) as PackageManifest;
  const turbo = JSON.parse(stripJsonc(readFileSync(join(dest, "turbo.jsonc"), "utf8"))) as {
    tags?: string[];
  };
  const tsconfig = JSON.parse(stripJsonc(readFileSync(join(dest, "tsconfig.json"), "utf8"))) as {
    extends?: string;
  };
  assert.deepEqual(checkMember({ dir: rel, pkg, turbo, tsconfig }), []);
  assert.deepEqual(checkMemberMetadata({ dir: rel, pkg, turbo }), []);
  assert.deepEqual(
    checkMemberFiles({
      dir: rel,
      pkg,
      files: readdirSync(dest),
      agents: readFileSync(join(dest, "AGENTS.md"), "utf8"),
      licenseText: readFileSync(join(dest, "LICENSE"), "utf8"),
      rootLicense: readFileSync(join(ROOT, "LICENSE"), "utf8"),
    }),
    [],
  );
  const imports = files
    .filter((file) => file.endsWith(".ts"))
    .flatMap((file) => checkImports(`${rel}/${file}`, readFileSync(join(dest, file), "utf8")));
  assert.deepEqual(imports, []);
  // Every export names a file the package has; a fresh package has none yet but its static files.
  assert.deepEqual(pkg.exports, { "./assets/*": "./assets/*" });
});
