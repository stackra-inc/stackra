/**
 * Stackra file contract:
 * Purpose: unit tests of `layoutFindings`: the template comes from `.agents/agents.yaml`'s `template` (STA-2941); a
 *          repository that names none, such as an app `stackra create` wrote, is held to the stackra template; and
 *          Flow's root config file is never read (Flow is retired, A61), so a Flow preset changes nothing; and the root
 *          `.gitmodules` is judged against package.json `stackra.layout.submodules`, so a private submodule left in a
 *          repository is a `layout` finding and removing it (or declaring a public one) clears it (STA-2918).
 * Boundary: test only; writes small repositories under the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0526 (decision 4); ADR 0528 (decision 2); STA-2941; ADR 0022 (test placement); the
 *                     owner's ruling of 2026-12-04 that Flow and the spec gate are retired (loop 1 amendment, items
 *                     A19 and A61).
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { layoutFindings } from "#node/functions/layout-findings.function";

/** A repository root holding `files` (path → text). */
const repository = (files: Readonly<Record<string, string>>): string => {
  const root = mkdtempSync(join(tmpdir(), "layout-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
};

/** The required entries plus `assets/`, which only the stackra template holds. */
const FILES = ["AGENTS.md", "README.md", "assets/logo.svg"];

/** The finding the neutral template gives `assets/`, the one entry of FILES it lacks. */
const ASSETS_NOT_NEUTRAL =
  "assets: not in the neutral template; remove it or declare it in package.json stackra.layout.allow with the reason (ADR 0526 d4)";

describe("layoutFindings", () => {
  it("reads the template from .agents/agents.yaml", () => {
    const root = repository({ ".agents/agents.yaml": "template: neutral\n" });
    const files = [...FILES, ".agents/agents.yaml", "docs/index.md"];
    expect(layoutFindings({ root, files }).map((f) => f.text)).toEqual([ASSETS_NOT_NEUTRAL]);
  });

  // L4: the neutral template still requires `docs/`, and package.json `stackra.layout.required` adds entries.
  it("reads the template's required entries and the repository's own", () => {
    const neutral = repository({ ".agents/agents.yaml": "template: neutral\n" });
    expect(
      layoutFindings({ root: neutral, files: [...FILES, ".agents/agents.yaml"] }).map(
        (f) => f.text,
      ),
    ).toEqual(["docs: missing; the neutral template has it (ADR 0526)", ASSETS_NOT_NEUTRAL]);
    const own = repository({
      "package.json": JSON.stringify({ stackra: { layout: { required: ["docs", 7] } } }),
    });
    expect(layoutFindings({ root: own, files: FILES }).map((f) => f.text)).toEqual([
      "docs: missing; this repository requires it (package.json stackra.layout.required)",
    ]);
  });

  // A created app has no .agents/agents.yaml: it is a Stackra app, so the stackra template is its default.
  it("holds a repository that names no template to the stackra template", () => {
    const root = repository({});
    expect(layoutFindings({ root, files: FILES })).toEqual([]);
  });

  // Flow is retired (A61): its configuration is neither read nor required. A neutral Flow preset used to pick the
  // neutral template here and flag `assets/`; now the stackra default applies, which allows every neutral entry.
  it("never reads Flow's root config file", () => {
    const root = repository({ "flow.config.json": '{ "preset": "neutral" }' });
    expect(layoutFindings({ root, files: [...FILES, "flow.config.json"] })).toEqual([]);
  });
});

/** The submodule findings of a temporary repository with `gitmodules` and package.json `stackra.layout`. */
function submoduleFindings(
  gitmodules: string | undefined,
  layout: Record<string, unknown> = {},
): string[] {
  const root = mkdtempSync(join(tmpdir(), "layout-findings-"));
  writeFileSync(join(root, "package.json"), JSON.stringify({ stackra: { layout } }));
  if (gitmodules !== undefined) writeFileSync(join(root, ".gitmodules"), gitmodules);
  const files = ["package.json", ...(gitmodules === undefined ? [] : [".gitmodules"])];
  return layoutFindings({ root, files })
    .filter((finding) => /submodule/.test(finding.text))
    .map((finding) => `${finding.rule}: ${finding.text}`);
}

/** A private notes submodule, as core carried until STA-2918. */
const NOTES =
  '[submodule ".notes"]\n\tpath = .notes\n\turl = https://github.com/example/private-notes.git\n';

describe("layoutFindings submodules", () => {
  it("reports an undeclared submodule as a layout finding", () => {
    const findings = submoduleFindings(NOTES, { allow: { ".gitmodules": "x", ".notes": "y" } });
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatch(/^layout: \.gitmodules: submodule \.notes /);
  });

  it("passes a repository without submodules", () => {
    expect(submoduleFindings(undefined)).toEqual([]);
  });

  it("passes a declared public submodule", () => {
    const text = '[submodule "vendor"]\n\tpath = vendor\n\turl = https://example.com/vendor.git\n';
    expect(submoduleFindings(text, { submodules: { vendor: "a public upstream" } })).toEqual([]);
  });
});
