/**
 * Stackra file contract:
 * Purpose: unit tests of the phase runners over a temporary repository: `configFindings` (with the ADR index and
 *          customer ADR link rules, STA-2851), `catalogueFindings`, `docsFindings` and `structureFindings` (with
 *          `listMembers` replaced, so no pnpm runs), and `readRepoContext` over a fresh git repository.
 * Boundary: test only; writes a temporary folder and runs `git init` there.
 * Runtime: node (vitest)
 * Governing contract: ADR 0282 (decision 3); ADR 0022 (test placement).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { catalogueFindings } from "#node/functions/catalogue-findings.function";
import { configFindings } from "#node/functions/config-findings.function";
import { docsFindings } from "#node/functions/docs-findings.function";
import { readRepoContext } from "#node/functions/read-repo-context.function";
import { structureFindings } from "#node/functions/structure-findings.function";

vi.mock("#node/functions/list-members.function", () => ({
  listMembers: (root: string) => [
    { name: "root", dir: "", path: root },
    { name: "@stackra/demo", dir: "packages/data/demo", path: join(root, "packages/data/demo") },
  ],
}));

/** A double quote, kept out of the import-shaped string below. */
const Q = '"';

/** A temporary repository holding `files` (path to text). */
function repo(files: Record<string, string>): { root: string; files: string[] } {
  const root = mkdtempSync(join(tmpdir(), "repo-checks-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return { root, files: Object.keys(files) };
}

describe("phase runners", () => {
  it("configFindings reports JSON configs, flow maps, the .gitignore line, the ADR register, index and links", () => {
    const context = repo({
      ".gitignore": "node_modules\n",
      "tools/x.json": "{}",
      "lefthook.yml": "a: { b: c }\n",
      "apps/docs/src/docs/adr/0001-first.mdx":
        '---\ndescription: "Accepted · 2026-10-19"\nstatus: accepted\n---\n',
      "apps/docs/adr/numbers.yaml": '"0002":\n  slug: second\n  status: accepted\n',
      "apps/docs/src/docs/customers/support.mdx": "See [0009](/adr/0009-ghost).\n",
    });
    expect(configFindings(context).map((f) => [f.rule, f.text])).toEqual([
      ["json-configs", expect.any(String)],
      ["yaml-flow-maps", expect.any(String)],
      ["gitignore-stackra", expect.any(String)],
      [
        "adr-numbers",
        "apps/docs/src/docs/adr/0001-first.mdx: ADR number 0001 is not in numbers.yaml (pnpm adr:reserve)",
      ],
      [
        "adr-index",
        "apps/docs/src/docs/adr/index.mdx: missing; every ADR page needs a row there (ADR template)",
      ],
      [
        "adr-index",
        "apps/docs/adr/numbers.yaml: 0002 is accepted, but there is no page apps/docs/src/docs/adr/0002-second.mdx",
      ],
      [
        "customer-adr-links",
        "apps/docs/src/docs/customers/support.mdx:1: links /adr/0009-ghost, which is no ADR page",
      ],
    ]);
  });

  it("configFindings holds a breaking @stackra release to its upgrade note (release-notes, STA-2835)", () => {
    const context = repo({
      ".gitignore": ".stackra/\n",
      "packages/data/demo/CHANGELOG.md":
        "# @stackra/demo\n\n## 0.30.0\n\n### Minor Changes\n\n- d5a7d0a: **Breaking route change.** Routes move.\n",
    });
    expect(configFindings(context).map((f) => f.rule)).toEqual(["release-notes"]);
  });

  it("configFindings reads a scaffold template as it renders: `port: {{PORT}}` is no flow map there", () => {
    const yaml = "environments:\n  dev:\n    port: {{PORT}}\n";
    const context = repo({
      ".gitignore": ".stackra/\n",
      "tools/scaffold/templates/apps/docs/runway.yaml": yaml,
      "apps/docs/runway.yaml": yaml,
    });
    // Unrendered, `{{PORT}}` is two nested flow maps.
    const flowMap =
      "apps/docs/runway.yaml:3: flow mapping; write a block mapping (YAML standard, STA-299)";
    expect(configFindings(context).map((f) => f.text)).toEqual([flowMap, flowMap]);
  });

  it("catalogueFindings and docsFindings read the listed files", () => {
    const context = repo({
      "packages/data/demo/assets/lang/fr/a.json": '{ "x": "y" }',
      "packages/data/demo/src/core/a.ts": "export const a = 1;\n",
    });
    expect(catalogueFindings(context)).toEqual([
      {
        rule: "catalogues",
        dir: "",
        text: "packages/data/demo/assets/lang: no en catalogue, the source every locale is checked against",
      },
    ]);
    expect(docsFindings(context).map((f) => f.text)).toEqual([
      "packages/data/demo/src/core/a.ts:1: missing the Stackra file contract header before the imports (ADR 0007)",
      "packages/data/demo/src/core/a.ts:1: export const a has no TSDoc block (ADR 0007)",
    ]);
  });

  it("structureFindings checks files and every member", async () => {
    const context = repo({
      "package.json": '{ "name": "root" }',
      LICENSE: "L",
      "packages/data/demo/package.json":
        '{ "name": "@stackra/wrong", "dependencies": { "x": "^1" } }',
      "packages/data/demo/src/a.test.ts": "",
      // Built with Q so this file's own source holds no import the check would flag.
      "packages/data/demo/src/core/b.ts": `import { c } from ${Q}../../c${Q};\n`,
    });
    const warn = vi.fn();
    const rules = (await structureFindings(context, { ci: false, warn })).map(
      (f) => `${f.rule} ${f.dir}`,
    );
    expect(rules).toContain("test-placement ");
    expect(rules).toContain("imports ");
    expect(rules).toContain("member packages/data/demo");
    expect(rules).toContain("member-files packages/data/demo");
    expect(warn).not.toHaveBeenCalled();
  });

  it("structureFindings checks a member's threat model and, in the Stackra repository, the platform page", async () => {
    const member = {
      "packages/data/demo/package.json": '{ "name": "@stackra/demo" }',
      "packages/data/demo/docs/threat-model.md": "# Threat model\n\n## Assets\n",
    };
    const product = repo({ "package.json": '{ "name": "product" }', ...member });
    const findings = await structureFindings(product, { ci: false, warn: vi.fn() });
    const threat = findings.filter((f) => f.rule === "threat-model");
    expect(threat.map((f) => f.dir)).toContain("packages/data/demo");
    expect(threat.map((f) => f.text)).toContain(
      'packages/data/demo/docs/threat-model.md: no "ASVS level: L1|L2|L3" line (ADR 0207, amendment of 2026-11-26)',
    );
    expect(findings.some((f) => f.rule === "threat-model-index")).toBe(false);

    const stackra = repo({ "package.json": '{ "name": "stackra" }', ...member });
    const own = await structureFindings(stackra, { ci: false, warn: vi.fn() });
    expect(own.filter((f) => f.rule === "threat-model-index").map((f) => f.text)).toEqual([
      "apps/docs/src/docs/customers/threat-model.mdx: missing; the platform threat model links every member's model (constitution SEC10)",
    ]);
  });

  it("readRepoContext lists tracked and untracked files that are not ignored", () => {
    const { root } = repo({ ".gitignore": "ignored.txt\n", "a.txt": "a", "ignored.txt": "i" });
    execFileSync("git", ["init", "-q"], { cwd: root });
    expect([...readRepoContext(root).files].sort()).toEqual([".gitignore", "a.txt"]);
  });
});
