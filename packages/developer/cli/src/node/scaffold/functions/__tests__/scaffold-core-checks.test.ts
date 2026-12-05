/**
 * Stackra file contract:
 * Purpose: proves a package fresh from `stackra new package <name> --entries …` (the `tools/scaffold/templates` path)
 *          passes core's own checks with no edits (lesson L156): oxlint with the repository's config, read by its exit
 *          status and its JSON counts, on a package rendered inside this checkout at a `packages/<category>/<name>`
 *          path, so the path-scoped overrides apply (a control file that breaks one proves it); gen's rule for the
 *          root tool configs (an authored `tsdown.config.ts` imports `./.stackra/tsdown.config`; no authored
 *          `vitest.config.ts`, which core's `.gitignore` hides and gen writes as its shim); no kind file whose class
 *          extends no kind base; and the member, metadata, file and import rules `stackra validate --repository` runs.
 * Boundary: renders under `<repo>/.stackra/scaffold-checks-*` (git-ignored), unformatted (oxfmt refuses ignored paths;
 *           formatting changes no rule here), and removes it after each test. gen, tsc and the build of the same
 *           package run in the integration tier, `scaffold-fresh-package.int.test.ts` (`test:int`).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0126 (member shapes and scaffold templates); ADR 0295
 *                     (decision 5: gen writes the tool configs); ADR 0233; lesson L156; STA-3262.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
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

/** One oxlint finding, as `--format json` writes it. */
type Diagnostic = { readonly code: string; readonly filename: string; readonly message: string };
/** oxlint's JSON report. */
type LintReport = { readonly diagnostics: readonly Diagnostic[]; readonly number_of_files: number };

/** Every file under `dir`, relative to it. */
function filesOf(dir: string, at = dir): string[] {
  return readdirSync(at).flatMap((name) => {
    const path = join(at, name);
    return statSync(path).isDirectory() ? filesOf(dir, path) : [relative(dir, path)];
  });
}

/**
 * Renders a package as `stackra new` writes it, inside this checkout under a git-ignored folder, hands it to `check`,
 * and removes it whatever happens.
 */
function withFreshPackage(
  extra: { readonly entries?: string; readonly data?: boolean },
  check: (made: { dest: string; rel: string; files: string[] }) => void,
): void {
  mkdirSync(join(ROOT, ".stackra"), { recursive: true });
  const root = mkdtempSync(join(ROOT, ".stackra", "scaffold-checks-"));
  try {
    const made = scaffold({
      kind: "package",
      name: "loyalty-kit",
      category: "commerce",
      description: "Loyalty points for a shop.",
      summary: "Reach for it to award and spend loyalty points.",
      home: ROOT,
      root,
      format: false,
      ...extra,
    });
    check({ ...made, files: filesOf(made.dest) });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

/**
 * Lints `files` with the repository's config and returns the report. The files are named one by one (a walk skips
 * the ignored folder) and `--no-ignore` keeps oxlint from dropping them; a refusal exits non-zero, which is read here.
 */
function lint(files: readonly string[]): { readonly status: number; readonly report: LintReport } {
  const args = ["-c", join(ROOT, ".oxlintrc.jsonc"), "--no-ignore", "--format", "json", ...files];
  try {
    return { status: 0, report: JSON.parse(execFileSync(OXLINT, args, { encoding: "utf8" })) };
  } catch (error) {
    const { status, stdout } = error as { status?: number; stdout?: string };
    return { status: status ?? 1, report: JSON.parse(stdout ?? "{}") as LintReport };
  }
}

test("gen keeps the root tool configs of a fresh package (L156)", () => {
  withFreshPackage({ entries: "react,native", data: true }, ({ dest, files }) => {
    // core's .gitignore hides packages/*/*/vitest.config.ts: gen's shim belongs there, not an authored file.
    assert.ok(!files.includes("vitest.config.ts"), "an authored vitest.config.ts is written");
    assert.ok(files.includes("tsdown.config.ts"), "tsdown.config.ts is missing");
    assert.ok(
      mergesGenerated("tsdown", readFileSync(join(dest, "tsdown.config.ts"), "utf8")),
      "tsdown.config.ts does not import ./.stackra/tsdown.config, so gen refuses it (shim_authored)",
    );
  });
});

test("a fresh package writes no config class or root module without its kind base (L156)", () => {
  withFreshPackage({}, ({ files }) => {
    // The CLI's own packageTemplate writes neither: a member with no root module is one module keyed by its folder.
    assert.deepEqual(
      files.filter((file) => /^src\/.*\.(config|module)\.ts$/.test(file)),
      [],
    );
  });
});

test("oxlint passes a fresh package with the repository's config and its path rules (L156)", () => {
  withFreshPackage({ entries: "react,native", data: true }, ({ dest, files }) => {
    const sources = files
      .filter((file) => /\.[cm]?[jt]sx?$/.test(file))
      .map((file) => join(dest, file));
    assert.ok(sources.length > 0, "no source file to lint");
    const clean = lint(sources);
    assert.deepEqual(clean.report.diagnostics, [], "oxlint refused the fresh package");
    assert.equal(clean.status, 0);
    assert.equal(clean.report.number_of_files, sources.length);

    // The control: a contracts file importing another entry breaks the contracts-only override, so the overrides
    // keyed on packages/<category>/<name>/src/... do apply where the package was rendered.
    const control = join(dest, "src/contracts/types/control.type.ts");
    mkdirSync(join(dest, "src/contracts/types"), { recursive: true });
    writeFileSync(control, 'import { a } from "#node/a";\n\nexport const b = a;\n');
    const refused = lint([control]);
    assert.notEqual(refused.status, 0);
    assert.ok(
      refused.report.diagnostics.some(
        (finding) => finding.code === "eslint(no-restricted-imports)",
      ),
      "the contracts override did not apply to the rendered path",
    );
  });
});

test("validate's member, file and import rules pass a fresh package (L156)", () => {
  withFreshPackage({ entries: "react", data: true }, ({ dest, rel, files }) => {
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
});
