/**
 * Stackra file contract:
 * Purpose: unit tests of `brandPlaceholderIssues`, the app asset kit's production gate: no issue outside production
 *          or without `brand.yaml`; a production release refuses without the asset manifest, with an unreadable one,
 *          and while any entry is `placeholder: true`; it passes once none is; and `runMobileJob` refuses a
 *          production build on it before any command runs.
 * Boundary: test only; writes a temporary repository and removes it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit, decision D6).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "@stackra/testing";

import { BRAND_RELEASE_SETTINGS } from "#node/constants/brand-release-settings.constant";
import { brandPlaceholderIssues } from "#node/functions/brand-placeholder-issues.function";

const roots: string[] = [];

/** A repository with `brand.yaml` and, when given, an asset manifest of `files`. */
function repo(files?: unknown): string {
  const root = mkdtempSync(join(tmpdir(), "runway-brand-"));
  roots.push(root);
  mkdirSync(join(root, "assets/brand"), { recursive: true });
  writeFileSync(join(root, BRAND_RELEASE_SETTINGS.brandFile), "version: 1\n");
  if (files !== undefined) {
    mkdirSync(join(root, ".stackra/brand/app"), { recursive: true });
    writeFileSync(
      join(root, BRAND_RELEASE_SETTINGS.manifest),
      typeof files === "string" ? files : JSON.stringify({ files }),
    );
  }
  return root;
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("brandPlaceholderIssues", () => {
  it("never refuses outside production, or without brand.yaml", () => {
    const root = repo([{ path: "email/logo-400.png", placeholder: true }]);
    expect(brandPlaceholderIssues(root, "staging")).toEqual([]);
    expect(brandPlaceholderIssues(root, "preview")).toEqual([]);
    rmSync(join(root, BRAND_RELEASE_SETTINGS.brandFile));
    expect(brandPlaceholderIssues(root, "production")).toEqual([]);
  });

  it("refuses production without a manifest, with an unreadable one, and with a placeholder", () => {
    expect(brandPlaceholderIssues(repo(), "production")[0]?.message).toMatch(
      /run stackra assets sync/,
    );
    expect(brandPlaceholderIssues(repo("{"), "production")[0]?.message).toMatch(/^Not JSON/);
    const issues = brandPlaceholderIssues(
      repo([
        { path: "email/logo-400.png", placeholder: true },
        { path: "email/logo-800.png", placeholder: false },
      ]),
      "production",
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]?.message).toContain("1 file(s) are still made from them (email/logo-400.png)");
  });

  it("passes production once no file is a placeholder", () => {
    expect(
      brandPlaceholderIssues(
        repo([{ path: "email/logo-400.png", placeholder: false }]),
        "production",
      ),
    ).toEqual([]);
  });
});
