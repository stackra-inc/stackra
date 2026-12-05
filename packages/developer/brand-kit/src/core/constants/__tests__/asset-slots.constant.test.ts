/**
 * Stackra file contract:
 * Purpose: unit tests of the slot catalogue rules: 36 slots (iOS 7, Android 9, web 11, desktop 6, repository 2, email
 *          1) with unique ids; a derived slot names an output its family renders (`FAMILY_OUTPUTS`) and inputs; a
 *          listed, system or later slot is never rendered and reads no source (decisions D8, D10); the Icon Composer
 *          slot is copied, never generated (D12); committed images exist only for the repository family (D3); and
 *          every derived file is made by its output from a composed app kit, at the slot's pixel size (fake renderer).
 * Boundary: test only; no resvg (the fake renderer records the width).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0441 (as amended: the app asset kit).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { AssetFamily } from "#contracts/enums/asset-family.enum";
import { SlotMake } from "#contracts/enums/slot-make.enum";
import { ASSET_SLOTS } from "#core/constants/asset-slots.constant";
import { FAMILY_OUTPUTS } from "#core/constants/family-outputs.constant";
import { brandKitInput } from "#core/functions/brand-kit-input.function";
import { generateBrand } from "#core/functions/generate-brand.function";
import { parseBrandYaml } from "#core/functions/parse-brand-yaml.function";
import { brandYaml } from "#core/functions/__tests__/brand-yaml.fixture";
import { PLACEHOLDERS } from "#core/functions/__tests__/placeholders.fixture";

const count = (family: string) => ASSET_SLOTS.filter((slot) => slot.family === family).length;

describe("ASSET_SLOTS", () => {
  it("lists 36 slots with unique ids, by family", () => {
    expect(ASSET_SLOTS).toHaveLength(36);
    expect(new Set(ASSET_SLOTS.map((slot) => slot.id)).size).toBe(36);
    expect([
      count(AssetFamily.Mobile),
      count(AssetFamily.Web),
      count(AssetFamily.Desktop),
      count(AssetFamily.Repository),
      count(AssetFamily.Email),
    ]).toEqual([16, 11, 6, 2, 1]);
  });

  it("renders a derived slot by an output of its family, from declared inputs", () => {
    for (const slot of ASSET_SLOTS.filter((row) => row.make === SlotMake.Derived)) {
      expect(slot.output, slot.id).toBeDefined();
      expect(FAMILY_OUTPUTS[slot.family], slot.id).toContain(slot.output);
      expect(slot.inputs.length, slot.id).toBeGreaterThan(0);
      expect(slot.files.length, slot.id).toBeGreaterThan(0);
    }
  });

  it("never renders store art, screenshots, system variants or later slots, and copies the layered icon", () => {
    const never = ASSET_SLOTS.filter((slot) =>
      ([SlotMake.Listed, SlotMake.System, SlotMake.Later] as readonly SlotMake[]).includes(
        slot.make,
      ),
    );
    expect(never.map((slot) => slot.id)).toEqual([
      "ios.app_icon_tinted",
      "ios.store_screenshots",
      "ios.app_preview",
      "android.feature_graphic",
      "android.store_screenshots",
      "web.manifest_screenshots",
      "desktop.tray_icons",
      "desktop.installer_art",
      "windows.store_tiles",
    ]);
    for (const slot of never)
      expect([slot.id, slot.inputs, slot.output]).toEqual([slot.id, [], undefined]);
    expect(ASSET_SLOTS.find((slot) => slot.id === "ios.icon_composer")?.make).toBe(SlotMake.Copied);
    expect(ASSET_SLOTS.find((slot) => slot.id === "android.feature_graphic")?.size).toBe(
      "1024 x 500 JPEG or 24-bit PNG, no alpha",
    );
  });

  it("commits only the repository images", () => {
    const committed = ASSET_SLOTS.filter((slot) => slot.committed !== undefined);
    expect(committed.map((slot) => slot.family)).toEqual(["repository", "repository"]);
    for (const slot of committed) expect(slot.committed?.length).toBe(slot.files.length);
  });

  it("makes every derived file at its slot's width", async () => {
    const read = parseBrandYaml(brandYaml(["repository", "email", "web", "mobile", "desktop"]));
    if (!("declaration" in read)) throw new Error(read.problems.join("; "));
    const files = new Map(
      ["mark.svg", "mark.mono.png", "logo.svg", "logo.dark.svg"].map((file) => [
        file,
        new Uint8Array(readFileSync(join(PLACEHOLDERS, file))),
      ]),
    );
    const input = brandKitInput(read.declaration, files, new Uint8Array());
    const outputs = [...new Set(Object.values(FAMILY_OUTPUTS).flat())];
    // The fake renderer writes the width it was asked for, so each file says how wide it was rendered.
    const made = await generateBrand(input, outputs, async (_svg, width) =>
      new TextEncoder().encode(`${width}`),
    );
    const byPath = new Map(made.map((file) => [file.path, new TextDecoder().decode(file.bytes)]));
    for (const slot of ASSET_SLOTS.filter((row) => row.make === SlotMake.Derived))
      for (const file of slot.files) {
        expect(byPath.has(file.path), `${slot.id}: ${file.path}`).toBe(true);
        if (file.width !== undefined)
          expect(byPath.get(file.path), file.path).toBe(`${file.width}`);
      }
  });
});
