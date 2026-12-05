/**
 * Stackra file contract:
 * Purpose: unit tests of `brandReleaseIssues`, the app asset kit's production gate in Runway: it refuses from the
 *          source files (the placeholders an app ships) for the family the release ships, even when `targets` leaves
 *          that family out and whatever the git-ignored asset manifest says; it passes once the sources are the
 *          app's own; a deleted `brand.yaml` is refused (Runway only asks for a family the product ships); the images
 *          an Expo config names are hashed too; and each issue's path is a real file.
 * Boundary: test only; writes a temporary repository and removes it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit, decision D6).
 */
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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

  it("passes once the mark is the app's own", async () => {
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
  });

  it("refuses a release whose brand.yaml was deleted, pointing at stackra assets list", async () => {
    const issues = await brandReleaseIssues(repo(), ["mobile"]);
    expect(issues).toHaveLength(1);
    expect(issues[0]?.path).toBe("assets/brand/brand.yaml");
    expect(issues[0]?.message).toContain("run stackra assets list");
  });

  it("hashes the images the Expo config names, and names real files", async () => {
    const root = repo();
    writeBrandSources(root, ["mobile"]);
    const placeholderIssues = await brandReleaseIssues(root, ["mobile"]);
    expect(
      placeholderIssues.every(
        (issue) => issue.path.startsWith("assets/brand/") && !issue.path.includes(" "),
      ),
    ).toBe(true);
    writeFileSync(
      join(root, "assets/brand/mark.svg"),
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>',
    );
    writeFileSync(
      join(root, "assets/brand/brand.yaml"),
      'version: 1\nname: { en: Acme }\nmark: mark.svg\ncolors: { brand: "#1C1E21" }\ntargets: [mobile]\n',
    );
    const app = join(root, ".stackra/mobile/app");
    mkdirSync(app, { recursive: true });
    copyFileSync(join(root, "assets/brand/mark.mono.png"), join(app, "foreground.png"));
    writeFileSync(
      join(app, "app.json"),
      JSON.stringify({
        expo: { android: { adaptiveIcon: { foregroundImage: "./foreground.png" } } },
      }),
    );
    const issues = await brandReleaseIssues(root, ["mobile"], { expoDirs: [app] });
    expect(issues.map((issue) => issue.path)).toEqual([join(app, "foreground.png")]);
    expect(issues[0]?.message).toContain("./foreground.png is still the Stackra placeholder");
    // A config written in code is not executed: its app.json is read instead (none here, so nothing to check).
    expect(
      await brandReleaseIssues(root, ["mobile"], { expoDirs: [join(root, "no-config")] }),
    ).toEqual([]);
  });
});
