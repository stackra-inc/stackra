/**
 * Stackra file contract:
 * Purpose: unit tests of `checkRepositoryLayout`: a repository that matches its template passes; a root src/, a script
 *          folder, an undeclared apps/ or extra entry, a tools/ without README, a missing README.md or AGENTS.md, an
 *          unknown template and a path with the retired Flow name are each one finding; declarations and members pass;
 *          `.agents/` and `docs/` are optional for the stackra template, since a new app may have neither (A19, A61),
 *          but the neutral template and a repository's own `stackra.layout.required` still require them (L4).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0526; ADR 0528; ADR 0529 (decision 5); ADR 0022 (test placement); the owner's ruling of
 *                     2026-12-04 that Flow and the spec gate are retired (loop 1 amendment, items A19 and A61).
 */
import { describe, expect, it } from "@stackra/testing";

import { checkRepositoryLayout } from "#node/functions/check-repository-layout.function";
import type { LayoutInput } from "#node/types/layout-input.type";

/** A stackra-preset repository with one services/ member and nothing extra. */
const BASE: LayoutInput = {
  entries: [".agents", "AGENTS.md", "README.md", "docs", "package.json", "services"],
  paths: ["services/example/package.json"],
  preset: "stackra",
  members: ["services"],
  allow: {},
  banned: [],
  toolsReadme: false,
};

describe("checkRepositoryLayout", () => {
  /** The baseline: template entries plus a member folder. */
  it("accepts a repository that matches its template", () => {
    expect(checkRepositoryLayout(BASE)).toEqual([]);
  });

  /** Each broken rule is one finding naming its ADR decision. */
  it("refuses root src, script folders, undeclared apps and extra entries", () => {
    const findings = checkRepositoryLayout({
      ...BASE,
      entries: [...BASE.entries, "src", "scripts", "bin", "apps", "misc"],
    });
    expect(findings).toHaveLength(5);
    expect(findings.join("\n")).toMatch(/src\/: no root src/);
    expect(findings.join("\n")).toMatch(/apps\/: only where an app is the product/);
  });

  /** A declaration with a reason allows an entry, but never a script folder. */
  it("lets a declaration allow apps and extras, not scripts", () => {
    const allow = {
      apps: "the product's published docs site",
      misc: "kept for a reason",
      scripts: "no",
    };
    const entries = [...BASE.entries, "apps", "misc", "scripts"];
    expect(checkRepositoryLayout({ ...BASE, entries, allow })).toHaveLength(1);
  });

  /**
   * The dated STATE.md snapshot and the .testbed folder are no template entries any more (STA-2940): a repository
   * that keeps one declares it.
   */
  it("refuses a root STATE.md and .testbed unless the repository declares them", () => {
    for (const preset of ["stackra", "neutral"]) {
      const entries = [...BASE.entries, "STATE.md", ".testbed"];
      const findings = checkRepositoryLayout({ ...BASE, preset, entries });
      expect(findings).toHaveLength(2);
      expect(findings.join("\n")).toMatch(/STATE\.md/);
      expect(findings.join("\n")).toMatch(/\.testbed/);
      const allow = { "STATE.md": "kept for a reason", ".testbed": "kept for a reason" };
      expect(checkRepositoryLayout({ ...BASE, preset, entries, allow })).toEqual([]);
    }
  });

  /** tools/ is allowed only with its README. */
  it("needs tools/README.md", () => {
    const entries = [...BASE.entries, "tools"];
    expect(checkRepositoryLayout({ ...BASE, entries })).toHaveLength(1);
    expect(checkRepositoryLayout({ ...BASE, entries, toolsReadme: true })).toEqual([]);
  });

  /**
   * A new app may have no agent setup and no docs folder: the `minimal` and `internal` starter profiles ship no
   * `docs/`, and an app may drop `.agents/` (A19, A61). Both stay allowed, so a repository that has them still passes.
   */
  it("does not require .agents/ or docs/", () => {
    const entries = BASE.entries.filter((name) => name !== ".agents" && name !== "docs");
    expect(checkRepositoryLayout({ ...BASE, entries })).toEqual([]);
  });

  /** README.md and AGENTS.md are what every profile ships at the root, so they stay required. */
  it("reports a missing README.md or AGENTS.md and an unknown template", () => {
    for (const missing of ["README.md", "AGENTS.md"]) {
      const entries = BASE.entries.filter((name) => name !== missing);
      expect(checkRepositoryLayout({ ...BASE, entries })).toEqual([
        `${missing}: missing; the stackra template has it (ADR 0526)`,
      ]);
    }
    expect(checkRepositoryLayout({ ...BASE, preset: "other" })).toHaveLength(1);
  });

  /**
   * L4: the required list is per template. The neutral template still requires `.agents` and `docs`; the stackra
   * template does not, but a repository on it (core) can require them of itself in package.json.
   */
  it("requires the neutral template's entries, and the entries a repository requires of itself", () => {
    const bare = BASE.entries.filter((name) => name !== ".agents" && name !== "docs");
    expect(checkRepositoryLayout({ ...BASE, entries: bare })).toEqual([]);
    expect(checkRepositoryLayout({ ...BASE, entries: bare, preset: "neutral" })).toEqual([
      ".agents: missing; the neutral template has it (ADR 0526)",
      "docs: missing; the neutral template has it (ADR 0526)",
    ]);
    expect(
      checkRepositoryLayout({ ...BASE, entries: bare, required: [".agents", "docs"] }),
    ).toEqual([
      ".agents: missing; this repository requires it (package.json stackra.layout.required)",
      "docs: missing; this repository requires it (package.json stackra.layout.required)",
    ]);
    expect(checkRepositoryLayout({ ...BASE, required: [".agents", "docs"] })).toEqual([]);
  });

  /** A repository's own banned names are refused in any case, outside the ADR registers. */
  it("refuses a path with a name the repository bans", () => {
    const paths = ["docs/Retired-Name/guide.md", "docs/adr/0001-retired-name.md", "docs/ok.md"];
    expect(checkRepositoryLayout({ ...BASE, paths, banned: ["retired-name"] })).toHaveLength(1);
  });

  /** The retired name is refused outside the ADR registers. */
  it("refuses figentra-flow in a path except in ADR history", () => {
    const paths = [
      "packages/figentra-flow/package.json",
      "apps/docs/src/docs/adr/0503-figentra-flow.mdx",
    ];
    expect(checkRepositoryLayout({ ...BASE, paths })).toHaveLength(1);
  });
});
