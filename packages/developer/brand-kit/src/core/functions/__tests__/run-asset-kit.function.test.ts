/**
 * Stackra file contract:
 * Purpose: golden and drift tests of `runAssetKit` with the real resvg renderer, on temporary app repositories that
 *          hold the shipped placeholders: a services-only app (`repository`, `email`) writes exactly the golden
 *          manifest and README block (fixtures beside this file) and the committed images; every PNG slot file of a
 *          full app (all five families) has its slot's pixel size, and the `.icns` and `.ico` carry their sizes; a
 *          second run writes nothing and the check passes; a changed committed image, README block or output file is
 *          drift; every made file is a placeholder until the mark and logos are replaced; a missing `brand.yaml` or
 *          logo is an issue, never a throw; and `releaseBlockers` names the placeholder slots.
 * Boundary: test only; writes under the OS temporary folder and removes it. Golden hashes pin resvg 2.6.2's bytes; a
 *           resvg upgrade regenerates the fixture (`UPDATE_GOLDEN=1`).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit, decisions D3, D4, D6, D7).
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "@stackra/testing";

import { SlotMake } from "#contracts/enums/slot-make.enum";
import { SlotState } from "#contracts/enums/slot-state.enum";
import { ASSET_DEFAULTS } from "#core/constants/asset-defaults.constant";
import { ASSET_SLOTS } from "#core/constants/asset-slots.constant";
import { appRepo } from "#core/functions/__tests__/app-repo.fixture";
import { assetReport } from "#core/functions/asset-report.function";
import { pngSize } from "#core/functions/png-size.function";
import { releaseBlockers } from "#core/functions/release-blockers.function";
import { runAssetKit } from "#core/functions/run-asset-kit.function";

const FIXTURES = new URL("./fixtures/", import.meta.url);
const roots: string[] = [];
const repo = (targets: readonly string[], extra?: string) => {
  const root = appRepo({ targets, ...(extra === undefined ? {} : { extra }) });
  roots.push(root);
  return root;
};
const out = (root: string, path: string) => join(root, ASSET_DEFAULTS.outDir, path);

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** Compares `actual` with the golden fixture `name`, or rewrites it under `UPDATE_GOLDEN=1`. */
function golden(name: string, actual: string): void {
  const file = new URL(name, FIXTURES);
  if (process.env["UPDATE_GOLDEN"] === "1") writeFileSync(file, actual);
  expect(actual).toBe(readFileSync(file, "utf8"));
}

describe("runAssetKit", () => {
  it("writes the golden slots of a services-only app, its committed images and README block", async () => {
    const root = repo(["repository", "email"]);
    const result = await runAssetKit({ root });
    expect(result.issues).toEqual([]);
    golden(
      "minimal.asset-manifest.golden.json",
      readFileSync(out(root, "asset-manifest.json"), "utf8"),
    );
    golden("minimal.readme.golden.md", readFileSync(join(root, ASSET_DEFAULTS.readme), "utf8"));
    for (const path of [
      ".github/assets/app/readme-banner-light.png",
      ".github/assets/app/readme-banner-dark.png",
      ".github/assets/app/social-preview.png",
    ])
      expect(result.changed, path).toContain(path);
    expect(pngSize(readFileSync(join(root, ".github/assets/app/social-preview.png")))).toEqual({
      width: 1280,
      height: 640,
    });
  });

  it("makes every slot of a full app at its size, then is idempotent and passes the check", async () => {
    const root = repo(["repository", "email", "web", "mobile", "desktop"]);
    expect((await runAssetKit({ root })).issues).toEqual([]);
    for (const slot of ASSET_SLOTS.filter((row) => row.make === SlotMake.Derived))
      for (const file of slot.files.filter((made) => made.width !== undefined)) {
        const size = pngSize(readFileSync(out(root, file.path)));
        expect(size?.width, file.path).toBe(file.width);
        if (file.height !== undefined) expect(size?.height, file.path).toBe(file.height);
      }
    const icns = readFileSync(out(root, "icons/desktop/icon.icns"));
    expect(icns.subarray(0, 4).toString()).toBe("icns");
    expect(icns.readUInt32BE(4)).toBe(icns.byteLength);
    const ico = readFileSync(out(root, "icons/desktop/icon.ico"));
    expect(ico.readUInt16LE(4)).toBe(7);
    const manifest = JSON.parse(readFileSync(out(root, "web/manifest.webmanifest"), "utf8"));
    expect(manifest.icons.map((icon: { purpose?: string }) => icon.purpose ?? "any")).toEqual([
      "any",
      "any",
      "maskable",
      "monochrome",
    ]);
    expect(existsSync(out(root, "logo/logo-dark.svg"))).toBe(true);

    expect((await runAssetKit({ root })).changed).toEqual([]);
    const check = await runAssetKit({ root, check: true });
    expect([check.ok, check.issues]).toEqual([true, []]);
  });

  it("reports drift in the committed images, the README block and the output folder", async () => {
    const root = repo(["repository", "email"]);
    await runAssetKit({ root });
    writeFileSync(join(root, ".github/assets/app/social-preview.png"), "edited");
    writeFileSync(join(root, ASSET_DEFAULTS.readme), "# Brand sources\n");
    writeFileSync(out(root, "email/logo-400.png"), "edited");
    writeFileSync(
      out(root, "asset-manifest.json"),
      readFileSync(out(root, "asset-manifest.json"), "utf8").replace(
        /"sha256": "[0-9a-f]+"/,
        '"sha256": "0"',
      ),
    );
    const check = await runAssetKit({ root, check: true });
    expect(check.issues.map((issue) => issue.code).sort()).toEqual([
      "stale_committed",
      "stale_output",
      "stale_readme_block",
    ]);
  });

  it("marks every made file a placeholder until the sources are replaced", async () => {
    const root = repo(["repository", "email", "mobile"]);
    const first = await runAssetKit({ root });
    // Every image carries the mark or the logo; the colour-only files (adaptive background, splash colours) do not.
    const images = first.manifest?.files.filter((file) => file.path.endsWith(".png")) ?? [];
    expect(images.length).toBeGreaterThan(20);
    expect(images.every((file) => file.placeholder === true)).toBe(true);
    expect(
      first.manifest?.files.find((file) => file.path.endsWith("adaptive-icon.json"))?.placeholder,
    ).toBe(false);
    expect(releaseBlockers(first.report).map((row) => row.slot)).toContain("ios.app_icon");

    const own =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#fff"/></svg>';
    for (const file of ["mark.svg", "logo.svg", "logo.dark.svg"])
      writeFileSync(join(root, "assets/brand", file), own);
    writeFileSync(
      join(root, "assets/brand/brand.yaml"),
      readFileSync(join(root, "assets/brand/brand.yaml"), "utf8").replace(
        "markMono: mark.mono.png\n",
        "",
      ),
    );
    const second = await runAssetKit({ root });
    expect(
      second.manifest?.files.filter((file) => file.placeholder).map((file) => file.path),
    ).toEqual([]);
    expect(releaseBlockers(second.report)).toEqual([]);
  });

  it("reports a missing declaration or logo instead of throwing", async () => {
    const root = repo(["repository"]);
    rmSync(join(root, "assets/brand/brand.yaml"));
    expect((await runAssetKit({ root })).issues.map((issue) => issue.code)).toEqual([
      "invalid_brand_yaml",
    ]);
    const noLogo = repo(["email"]);
    writeFileSync(
      join(noLogo, "assets/brand/brand.yaml"),
      readFileSync(join(noLogo, "assets/brand/brand.yaml"), "utf8").replace(/logo:\n.*\n.*\n/, ""),
    );
    const result = await runAssetKit({ root: noLogo });
    expect(result.issues.map((issue) => issue.code)).toEqual(["missing_source"]);
    expect(result.report.rows.find((row) => row.slot === "email.logo")?.state).toBe(
      SlotState.Missing,
    );
  });
});

describe("assetReport", () => {
  it("lists store art as missing until a file is there, and refuses a small PNG mark", async () => {
    const root = repo(["mobile"]);
    const before = await assetReport(root);
    expect(before.rows.find((row) => row.slot === "android.feature_graphic")?.state).toBe(
      SlotState.Missing,
    );
    expect(before.rows.find((row) => row.slot === "ios.app_icon_tinted")?.state).toBe(
      SlotState.NotMade,
    );
    expect(before.rows).toHaveLength(16);
    writeFileSync(
      join(root, "assets/brand/brand.yaml"),
      readFileSync(join(root, "assets/brand/brand.yaml"), "utf8").replace(
        "mark: mark.svg",
        "mark: small.png",
      ),
    );
    // A 24-byte PNG header saying 512 x 512 is enough for the size check.
    const header = Buffer.alloc(24);
    header.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    header.writeUInt32BE(512, 16);
    header.writeUInt32BE(512, 20);
    writeFileSync(join(root, "assets/brand/small.png"), header);
    expect((await assetReport(root)).problems).toEqual([
      "assets/brand/small.png: 512 x 512 is smaller than the 1024 x 1024 its largest slot needs",
    ]);
  });
});
