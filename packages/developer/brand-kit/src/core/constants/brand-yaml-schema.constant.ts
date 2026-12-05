/**
 * Stackra file contract:
 * Purpose: `BRAND_YAML_SCHEMA`, the zod schema of an app's `assets/brand/brand.yaml` (`BrandDeclaration`), which
 *          `parseBrandYaml` checks. The shipped `schema/brand.json` is a byte copy of the canonical
 *          `tools/schemas/brand.schema.json`; a test derives the JSON Schema from this zod and compares, so the two
 *          cannot drift (the runway schema pattern).
 * Boundary: shape only. Whether a named file exists, is square or is still a placeholder is `assetReport`'s check;
 *           the contrast between `brand` and `onBrand` is a refinement here (JSON Schema cannot state it).
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D1 and D2).
 */
import { z } from "zod";

import { AssetFamily } from "#contracts/enums/asset-family.enum";
import { contrastRatio } from "@stackra/tokens";

/** The `#RRGGBB` shape. */
const HEX = /^#[0-9A-Fa-f]{6}$/;

/** A `#RRGGBB` colour. */
const COLOR = z.string().regex(HEX, "Expected a #RRGGBB colour");

/** A file under `assets/brand/`: relative, `/`-separated, no `..` segment and no hidden first segment. */
const FILE = z
  .string()
  .regex(
    /^(?!.*(?:^|\/)\.\.(?:\/|$))[A-Za-z0-9_][A-Za-z0-9._/-]*$/,
    "Expected a path inside assets/brand/",
  );

/** A name per locale; English is required. Locale keys are BCP 47 tags (`en`, `ar`, `pt-BR`). */
const NAME = z.object({ en: z.string().min(1) }).catchall(z.string().min(1));

/** A share of the canvas side. */
const SHARE = z.number().min(0.1).max(1);

/** The shape of `brand.yaml`. */
export const BRAND_YAML_SCHEMA = z
  .strictObject({
    $schema: z.string().optional(),
    version: z.literal(1),
    name: NAME,
    shortName: NAME.optional(),
    mark: FILE,
    markMono: FILE.optional(),
    logo: z.strictObject({ light: FILE, dark: FILE.optional() }).optional(),
    colors: z.strictObject({
      brand: COLOR,
      onBrand: COLOR.optional(),
      background: z.strictObject({ light: COLOR, dark: COLOR }).optional(),
      theme: COLOR.optional(),
    }),
    overrides: z
      .strictObject({
        appIcon: FILE.optional(),
        iosIconComposer: FILE.optional(),
        social: FILE.optional(),
        splash: FILE.optional(),
      })
      .optional(),
    padding: z
      .strictObject({
        appIcon: SHARE.optional(),
        // At most 0.56: a square mark wider than that leaves the maskable 40 % circle (and near 0.61, Android's 66 dp).
        adaptive: z.number().min(0.1).max(0.56).optional(),
        monochrome: SHARE.optional(),
        splash: SHARE.optional(),
      })
      .optional(),
    targets: z.array(z.enum(Object.values(AssetFamily) as [AssetFamily, ...AssetFamily[]])),
  })
  // Icons put `onBrand` art on `brand`: below 3:1 (WCAG non-text contrast) the mark is hard to see.
  // `@stackra/tokens`' WCAG ratio. zod runs refinements even when a colour failed its own check, and the ratio throws
  // on anything but #RRGGBB, so a malformed colour passes here and is reported once, by its own key.
  .refine(
    (value) =>
      !HEX.test(value.colors?.brand ?? "") ||
      value.colors?.onBrand === undefined ||
      !HEX.test(value.colors.onBrand) ||
      contrastRatio(value.colors.brand, value.colors.onBrand) >= 3,
    {
      path: ["colors", "onBrand"],
      message: "colors.onBrand needs at least 3:1 contrast against colors.brand",
    },
  )
  // The refinements below guard their own shapes for the same reason: a bad value is reported by its key, once.
  // A family listed twice is a typo; the slot table would not change, so it is refused rather than ignored.
  .refine(
    (value) =>
      !Array.isArray(value.targets) || new Set(value.targets).size === value.targets.length,
    {
      path: ["targets"],
      message: "targets lists a family twice",
    },
  )
  // The short name sits under the icon, where about twelve characters fit.
  .refine(
    (value) =>
      Object.values(value.shortName ?? {}).every(
        (text) => typeof text !== "string" || [...text].length <= 12,
      ),
    {
      path: ["shortName"],
      message: "shortName is at most 12 characters per locale",
    },
  );
