/**
 * Stackra file contract:
 * Purpose: unit tests of the app asset kit's release gate and source safety: `releasePlaceholderFindings` checks the
 *          required slots of the families a release ships from the source files (not `targets`, not the manifest),
 *          and `assertNoPlaceholdersForRelease` throws on them; a deleted `brand.yaml` is refused when the caller
 *          knows the release ships those families; each finding names a real file; an Expo config's Stackra images
 *          are found; the brand sources fingerprint changes with them; a symlinked or escaping source is refused, and so is
 *          a write through a symlinked README or `.github/assets/app` (the target stays untouched); live `<text>`, a
 *          JPEG and a malformed SVG are findings, never a throw; the README block does not depend on local screenshot
 *          captures; a family kit's manifest lists maskable icons only when it makes them; the monochrome slots fill
 *          their square; and `padding.adaptive` stops at the maskable safe zone.
 * Boundary: test only; writes under the OS temporary folder and removes it. Real resvg renders.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit, decision D6).
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "@stackra/testing";

import { BrandOutput } from "#contracts/enums/brand-output.enum";
import { PlaceholderReleaseError } from "#core/errors/placeholder-release.error";
import { appRepo } from "#core/functions/__tests__/app-repo.fixture";
import { brandYaml } from "#core/functions/__tests__/brand-yaml.fixture";
import { fakeRender } from "#core/functions/__tests__/fake-render.fixture";
import { kitInput } from "#core/functions/__tests__/kit-input.fixture";
import { assertNoPlaceholdersForRelease } from "#core/functions/assert-no-placeholders-for-release.function";
import { assetReport } from "#core/functions/asset-report.function";
import { brandSourcesFingerprint } from "#core/functions/brand-sources-fingerprint.function";
import { expoIconPlaceholderFindings } from "#core/functions/expo-icon-placeholder-findings.function";
import { generateBrand } from "#core/functions/generate-brand.function";
import { parseBrandYaml } from "#core/functions/parse-brand-yaml.function";
import { releasePlaceholderFindings } from "#core/functions/release-placeholder-findings.function";
import { runAssetKit } from "#core/functions/run-asset-kit.function";

const roots: string[] = [];
const repo = (targets: readonly string[]) => {
  const root = appRepo({ targets });
  roots.push(root);
  return root;
};
const yaml = (root: string) => join(root, "assets/brand/brand.yaml");
const OWN =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("releasePlaceholderFindings", () => {
  it("checks the required slots of the shipped family from the sources, whatever targets says", async () => {
    const root = repo(["email"]);
    writeFileSync(join(root, ".stackra-manifest-ignored"), "");
    const mobile = await releasePlaceholderFindings(root, ["mobile"]);
    expect(mobile.map((finding) => finding.code)).toContain("placeholder_slot");
    expect(mobile.some((finding) => finding.message.startsWith("App icon (iOS) is still"))).toBe(
      true,
    );
    // The email logo is recommended, not required: no release refuses it, the doctor warns.
    expect(await releasePlaceholderFindings(root, ["email"])).toEqual([]);
    await expect(
      assertNoPlaceholdersForRelease(root, { what: "A store submission", families: ["mobile"] }),
    ).rejects.toThrow(PlaceholderReleaseError);
  });

  it("passes once the mark is the app's own, and without brand.yaml", async () => {
    const root = repo(["mobile", "web"]);
    writeFileSync(join(root, "assets/brand/mark.svg"), OWN);
    writeFileSync(
      yaml(root),
      readFileSync(yaml(root), "utf8").replace("markMono: mark.mono.png\n", ""),
    );
    expect(await releasePlaceholderFindings(root, ["mobile", "web"])).toEqual([]);
    rmSync(yaml(root));
    expect(await releasePlaceholderFindings(root, ["mobile"])).toEqual([]);
    // A caller that knows the release ships these families refuses a deleted brand.yaml.
    const missing = await releasePlaceholderFindings(root, ["mobile"], {
      requireDeclaration: true,
    });
    expect(missing.map((finding) => [finding.code, finding.path])).toEqual([
      ["missing_brand_yaml", "assets/brand/brand.yaml"],
    ]);
    expect(missing[0]?.message).toContain("run stackra assets list");
  });

  it("names a real source file as each finding's path", async () => {
    const findings = await releasePlaceholderFindings(repo(["mobile"]), ["mobile"]);
    expect(new Set(findings.map((finding) => finding.path))).toEqual(
      new Set(["assets/brand/mark.svg"]),
    );
  });

  it("finds Stackra placeholders among the images an Expo config names", () => {
    const root = repo(["mobile"]);
    const app = join(root, "template");
    mkdirSync(app);
    copyFileSync(join(root, "assets/brand/mark.mono.png"), join(app, "splash.png"));
    writeFileSync(join(app, "own.png"), "own");
    writeFileSync(
      join(app, "app.json"),
      JSON.stringify({
        expo: { icon: "./own.png", plugins: [["expo-splash-screen", { image: "./splash.png" }]] },
      }),
    );
    expect(expoIconPlaceholderFindings(app).map((finding) => finding.path)).toEqual([
      join(app, "splash.png"),
    ]);
    writeFileSync(join(app, "app.json"), "{");
    expect(expoIconPlaceholderFindings(app).map((finding) => finding.code)).toEqual([
      "expo_config_invalid",
    ]);
  });

  it("fingerprints the brand sources, so a build records which ones it used", async () => {
    const root = repo(["mobile"]);
    const before = await brandSourcesFingerprint(root);
    writeFileSync(join(root, "assets/brand/mark.svg"), OWN);
    expect(await brandSourcesFingerprint(root)).not.toBe(before);
    rmSync(yaml(root));
    expect(await brandSourcesFingerprint(root)).toBe("none");
  });
});

describe("source and write safety", () => {
  it("refuses a symlinked source instead of reading it", async () => {
    const root = repo(["repository"]);
    const outside = join(tmpdir(), `stackra-outside-${process.pid}.svg`);
    writeFileSync(outside, OWN);
    rmSync(join(root, "assets/brand/logo.svg"));
    symlinkSync(outside, join(root, "assets/brand/logo.svg"));
    const report = await assetReport(root);
    rmSync(outside);
    expect(report.problems).toContain(
      "assets/brand/logo.svg: is a symlink or leaves assets/brand/; commit the file itself",
    );
  });

  it("refuses to write through a symlinked README or .github/assets/app", async () => {
    const root = repo(["repository"]);
    const target = join(root, "package.json");
    writeFileSync(target, "{}\n");
    rmSync(join(root, "assets/brand/README.md"));
    symlinkSync(target, join(root, "assets/brand/README.md"));
    mkdirSync(join(root, ".github/assets"), { recursive: true });
    mkdirSync(join(root, "elsewhere"));
    symlinkSync(join(root, "elsewhere"), join(root, ".github/assets/app"));
    const result = await runAssetKit({ root });
    expect(
      result.issues.filter((issue) => issue.code === "unsafe_path").map((issue) => issue.path),
    ).toEqual([
      "assets/brand/README.md",
      ".github/assets/app/readme-banner-light.png",
      ".github/assets/app/readme-banner-dark.png",
      ".github/assets/app/social-preview.png",
    ]);
    expect(readFileSync(target, "utf8")).toBe("{}\n");
    expect(existsSync(join(root, "elsewhere/social-preview.png"))).toBe(false);
  });

  it("reports live text, a JPEG and a malformed SVG as findings, never a throw", async () => {
    const root = repo(["email"]);
    writeFileSync(
      join(root, "assets/brand/logo.svg"),
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 20"><text x="0" y="15">Acme</text></svg>',
    );
    expect((await assetReport(root)).problems).toContain(
      "assets/brand/logo.svg: has live <text>, which renders without fonts and would vanish; convert the text to paths (outlines) in your design tool",
    );
    writeFileSync(
      yaml(root),
      readFileSync(yaml(root), "utf8").replace("light: logo.svg", "light: logo.jpg"),
    );
    writeFileSync(join(root, "assets/brand/logo.jpg"), "ÿØÿ not a png");
    const jpeg = await runAssetKit({ root });
    expect(jpeg.issues.map((issue) => issue.message)).toContain(
      "assets/brand/logo.jpg: use an SVG or a PNG (other formats, such as JPEG, are not read)",
    );
    writeFileSync(
      yaml(root),
      readFileSync(yaml(root), "utf8").replace("light: logo.jpg", "light: broken.svg"),
    );
    writeFileSync(join(root, "assets/brand/broken.svg"), "<svg");
    expect((await runAssetKit({ root })).issues.map((issue) => issue.code)).toEqual([
      "render_failed",
    ]);
  });

  it("writes the same README block whether or not screenshots were captured locally", async () => {
    const root = repo(["mobile"]);
    await runAssetKit({ root });
    const before = readFileSync(join(root, "assets/brand/README.md"), "utf8");
    mkdirSync(join(root, ".stackra/screenshots/app/en"), { recursive: true });
    writeFileSync(join(root, ".stackra/screenshots/app/en/01-home.png"), "png");
    expect((await runAssetKit({ root, check: true })).issues).toEqual([]);
    expect(readFileSync(join(root, "assets/brand/README.md"), "utf8")).toBe(before);
    expect(before).toContain("| App Store screenshots |");
  });
});

describe("composition", () => {
  it("lists maskable icons in a family kit's manifest only when the run makes them", async () => {
    const input = kitInput([...kitInput().files, "logos/app-icon/maskable.svg"]);
    const icons = async (outputs: BrandOutput[]) => {
      const files = await generateBrand(input, outputs, fakeRender);
      const manifest = files.find((file) => file.path === "web/manifest.webmanifest");
      return JSON.parse(new TextDecoder().decode(manifest?.bytes)).icons.length as number;
    };
    expect(await icons([BrandOutput.WebManifest])).toBe(2);
    expect(await icons([BrandOutput.WebManifest, BrandOutput.MaskableIcon])).toBe(4);
  });

  it("stops padding.adaptive at the maskable safe zone and accepts a monochrome share", () => {
    expect("problems" in parseBrandYaml(brandYaml(["web"], "padding: { adaptive: 0.7 }"))).toBe(
      true,
    );
    expect(
      "declaration" in
        parseBrandYaml(brandYaml(["web"], "padding: { adaptive: 0.55, monochrome: 0.9 }")),
    ).toBe(true);
    expect(
      "declaration" in parseBrandYaml(brandYaml(["web"]).replace('  onBrand: "#E2E9F0"\n', "")),
    ).toBe(true);
  });
});
