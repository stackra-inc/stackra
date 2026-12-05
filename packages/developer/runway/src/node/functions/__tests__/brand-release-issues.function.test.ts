/**
 * Stackra file contract:
 * Purpose: unit tests of `brandReleaseIssues`, the app asset kit's production gate in Runway: it refuses from the
 *          source files (the placeholders an app ships) for the family the release ships, even when `targets` leaves
 *          that family out and whatever the git-ignored asset manifest says; it passes once the sources are the
 *          app's own; and an app without `brand.yaml` is never refused.
 * Boundary: test only; writes a temporary repository and removes it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit, decision D6).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "@stackra/testing";

import { brandReleaseIssues } from "#node/functions/brand-release-issues.function";
import { writeBrandSources } from "#node/functions/__tests__/fixtures/brand-sources.fixture";

const roots: string[] = [];
const repo = () => {
  const root = mkdtempSync(join(tmpdir(), "runway-brand-"));
  roots.push(root);
  return root;
};

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("brandReleaseIssues", () => {
  it("refuses a mobile release from the sources, even when targets leaves mobile out", async () => {
    const root = repo();
    writeBrandSources(root, ["repository", "email"]);
    // A hand-made manifest claiming nothing is a placeholder changes nothing.
    mkdirSync(join(root, ".stackra/brand/app"), { recursive: true });
    writeFileSync(join(root, ".stackra/brand/app/asset-manifest.json"), '{"files":[]}');
    const issues = await brandReleaseIssues(root, ["mobile"]);
    expect(issues.map((issue) => issue.message)).toContain(
      "App icon (iOS) is still the Stackra placeholder (assets/brand/mark.svg + colors); replace the source in assets/brand/ before a production release",
    );
    expect((await brandReleaseIssues(root, ["web"])).length).toBeGreaterThan(0);
  });

  it("passes once the mark is the app's own, and without brand.yaml", async () => {
    const root = repo();
    writeBrandSources(root, ["mobile"]);
    writeFileSync(
      join(root, "assets/brand/mark.svg"),
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>',
    );
    writeFileSync(
      join(root, "assets/brand/brand.yaml"),
      'version: 1\nname: { en: Acme }\nmark: mark.svg\ncolors: { brand: "#1C1E21" }\ntargets: [mobile]\n',
    );
    expect(await brandReleaseIssues(root, ["mobile"])).toEqual([]);
    expect(await brandReleaseIssues(repo(), ["mobile"])).toEqual([]);
  });
});
